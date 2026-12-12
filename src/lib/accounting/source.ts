import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { expenses as demoAppExpenses, properties as demoProperties, img } from "@/lib/app/data";
import { getRepo } from "@/lib/data";
import type { Booking as AppBooking, Property as AppProperty } from "@/lib/app/types";
import { toMinor, type Currency } from "@/lib/billing/money";
import { currencyFor } from "@/lib/app/format";
import type { Country } from "@/lib/billing/tax";
import { getCurrentOrg, getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_ACCOUNTS } from "./accounts";
import { EMPTY_COMPLIANCE, type ComplianceSettings } from "./compliance";
import { loadCompliance } from "./compliance-store";
import { municipalityFromPlace, findMunicipality } from "./levy-registry";
import { lodgingTaxRules } from "./visitor-levy";
import { CATEGORY_FROM_LABEL, DEMO_MUNICIPALITIES, DEMO_OWNER_BY_NAME, DEMO_SETTINGS, demoHistoricExpenses, demoOwners } from "./demo";
import { isoDay } from "./period";
import type { AccountingData } from "./reports";
import type { AccountingSettings, AcctBooking, AcctBookingStatus, AcctExpense, AcctProperty, ExpenseCategory, Owner, OwnerAgreement, OwnerStatement } from "./types";

export type StatementStatusMap = Record<string, OwnerStatement["status"]>;

export interface LoadedAccounting extends AccountingData {
  mode: "demo" | "live";
  today: string;
  statementStatus: StatementStatusMap;
  /** Dagsgrenser, kanalinnkreving og egne lokale avgifter (se compliance-store). */
  compliance: ComplianceSettings;
}

export interface OwnerInput {
  id?: string;
  name: string;
  kind: Owner["kind"];
  email: string | null;
  phone: string | null;
  orgNumber: string | null;
  bankAccount: string | null;
  address: string | null;
  vatRegistered: boolean;
  propertyIds?: string[];
}

export type ExpenseInput = Omit<AcctExpense, "id">;

// ---------------------------------------------------------------------------
// Konvertering fra dashboardets typer
// ---------------------------------------------------------------------------

const COUNTRY: Record<string, Country> = { Norge: "NO", Sverige: "SE", Danmark: "DK", Finland: "FI" };
const STATUS: Record<string, AcctBookingStatus> = {
  bekreftet: "confirmed",
  forespørsel: "inquiry",
  avbestilt: "cancelled",
  innsjekket: "checked_in",
  fullført: "completed",
};

const COUNTRIES: Country[] = ["NO", "SE", "DK", "FI"];
const asCountry = (v: unknown): Country => (COUNTRIES.includes(String(v ?? "").toUpperCase() as Country) ? (String(v).toUpperCase() as Country) : "NO");

/** Kommune for en eiendom: det som er lagret, ellers forslag ut fra stedsnavnet (bare kommuner i listen). */
function municipalityOf(code: string | null | undefined, name: string | null | undefined, city: string | null | undefined, country: Country) {
  if (code) return { municipalityCode: code, municipality: name || findMunicipality(code)?.name || city || null, municipalitySuggested: false };
  const guess = country === "NO" ? municipalityFromPlace(name) ?? municipalityFromPlace(city) : null;
  if (guess) return { municipalityCode: guess, municipality: findMunicipality(guess)?.name ?? name ?? city ?? null, municipalitySuggested: true };
  return { municipalityCode: null, municipality: name || city || null, municipalitySuggested: false };
}

function fromAppProperty(p: AppProperty, ownerOverride?: Record<string, string | null>, demo = false): AcctProperty {
  // Demo: kommunenummer for demostedene, så rapportene har noe å vise uten at noe er lagt inn.
  const m = demo ? DEMO_MUNICIPALITIES[p.city] : undefined;
  const country = COUNTRY[p.country] ?? "NO";
  const ownerId =
    ownerOverride && p.id in ownerOverride ? ownerOverride[p.id] : p.ownerId ? p.ownerId : p.owner === "Egen" ? null : DEMO_OWNER_BY_NAME[p.owner] ?? null;
  return {
    id: p.id,
    name: p.name,
    nickname: p.nickname,
    country,
    ...municipalityOf(p.municipalityCode ?? m?.code, p.municipality ?? m?.name, p.city, country),
    registrationNumber: p.registrationNumber ?? null,
    ownerId,
    image: p.images[0] ? img(p.images[0], 160) : undefined,
  };
}

function fromAppBooking(b: AppBooking, guestName: (id: string) => string | undefined): AcctBooking {
  const kind = (b as AppBooking & { kind?: AcctBooking["kind"] }).kind ?? "reservation";
  return {
    id: b.id,
    code: b.code,
    propertyId: b.propertyId,
    guestName: guestName(b.guestId) ?? "Gjest",
    channel: b.channel,
    checkIn: isoDay(b.checkIn),
    checkOut: isoDay(b.checkOut),
    nights: b.nights,
    status: STATUS[b.status] ?? "confirmed",
    kind,
    accommodation: toMinor(b.accommodation),
    cleaningFee: toMinor(b.cleaningFee),
    extraFees: 0,
    taxes: toMinor(b.taxes),
    total: toMinor(b.total),
    channelFee: toMinor(b.channelFee),
    guests: Math.max(1, (b.adults ?? 0) + (b.children ?? 0)),
  };
}

// ---------------------------------------------------------------------------
// Demo: muterbar tilstand i minnet (nullstilles ved omstart)
// ---------------------------------------------------------------------------

interface DemoState {
  owners: Owner[];
  propertyOwner: Record<string, string | null>;
  expenses: AcctExpense[];
  statementStatus: StatementStatusMap;
  settings: AccountingSettings;
  seq: number;
}

const g = globalThis as unknown as { __fjordlyAccounting?: DemoState };

function demoState(): DemoState {
  if (!g.__fjordlyAccounting) {
    const today = isoDay(new Date());
    const props = demoProperties.map((p) => fromAppProperty(p, undefined, true));
    const appExpenses: AcctExpense[] = demoAppExpenses.map((e) => {
      const category: ExpenseCategory = CATEGORY_FROM_LABEL[e.category] ?? "other";
      const amount = toMinor(e.amount);
      const prop = props.find((p) => p.id === e.propertyId);
      const vatAmount = category === "other" ? 0 : Math.round(amount - amount / 1.25);
      return {
        id: e.id,
        date: isoDay(e.date),
        propertyId: e.propertyId,
        category,
        description: e.description,
        vendor: e.description.includes(" – ") ? e.description.split(" – ")[0] : undefined,
        amount,
        vatAmount,
        // Renhold dekkes av vaskegebyret forvalter beholder; øvrige utlegg på eiers eiendom viderefaktureres.
        billableToOwner: Boolean(prop?.ownerId) && category !== "cleaning",
        hasReceipt: true,
      };
    });
    const ownedIds = props.filter((p) => p.ownerId).map((p) => p.id);
    g.__fjordlyAccounting = {
      owners: demoOwners(),
      propertyOwner: Object.fromEntries(props.map((p) => [p.id, p.ownerId])),
      expenses: [...appExpenses, ...demoHistoricExpenses(today, ownedIds)],
      statementStatus: {},
      settings: DEMO_SETTINGS,
      seq: 100,
    };
    // Forrige måneds oppgjør er allerede sendt til eierne som har portal, så portalen har noe å vise.
    const s = g.__fjordlyAccounting;
    const [y, m] = today.split("-").map(Number);
    const prev = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
    for (const o of s.owners) if (o.portalAccess) s.statementStatus[`${o.id}:${prev}`] = "sent";
  }
  return g.__fjordlyAccounting;
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------

async function sb(): Promise<SupabaseClient> {
  // Nye tabeller (owner_agreements, owner_statements …) er ikke i de genererte typene ennå.
  return (await createClient()) as unknown as SupabaseClient;
}

const kr2minor = (v: unknown) => toMinor(Number(v ?? 0));

const LIVE_STATUS: Record<string, AcctBookingStatus> = {
  inquiry: "inquiry",
  pending: "inquiry",
  confirmed: "confirmed",
  checked_in: "checked_in",
  checked_out: "completed",
  cancelled: "cancelled",
  no_show: "cancelled",
};

type Row = Record<string, unknown>;

function agreementFromRow(a: Row | undefined): OwnerAgreement {
  return {
    commissionPercent: Number(a?.commission_percent ?? 20),
    commissionBase: (a?.commission_base as OwnerAgreement["commissionBase"]) ?? "accommodation",
    cleaningFeeTo: (a?.cleaning_fee_to as OwnerAgreement["cleaningFeeTo"]) ?? "manager",
    channelFeesBorneBy: (a?.channel_fees_borne_by as OwnerAgreement["channelFeesBorneBy"]) ?? "owner",
    expenseMarkupPercent: Number(a?.expense_markup_percent ?? 0),
    monthlyFee: kr2minor(a?.monthly_fee),
    recognition: (a?.recognition as OwnerAgreement["recognition"]) ?? "checkout",
    payoutDay: Number(a?.payout_day ?? 10),
    validFrom: String(a?.valid_from ?? "2000-01-01"),
    model: (a?.model as OwnerAgreement["model"]) ?? "agent",
    notes: (a?.notes as string) ?? undefined,
  };
}

function ownerFromRow(o: Row, agreements: Row[]): Owner {
  const mine = agreements.filter((a) => a.owner_id === o.id).sort((x, y) => String(y.valid_from).localeCompare(String(x.valid_from)));
  const fallback = o.commission_percent != null ? { commission_percent: o.commission_percent } : undefined;
  return {
    id: String(o.id),
    name: String(o.name),
    kind: (o.kind as Owner["kind"]) ?? "person",
    email: (o.email as string) ?? null,
    phone: (o.phone as string) ?? null,
    orgNumber: (o.org_number as string) ?? null,
    bankAccount: (o.bank_account as string) ?? null,
    address: (o.address as string) ?? null,
    portalAccess: Boolean(o.portal_access),
    vatRegistered: Boolean(o.vat_registered),
    agreement: agreementFromRow(mine[0] ?? fallback),
    createdAt: String(o.created_at ?? "").slice(0, 10),
  };
}

async function loadLive(): Promise<LoadedAccounting> {
  const org = await getCurrentOrg();
  if (!org) throw new Error("Ingen organisasjon");
  const orgId = org.organization.id;
  const db = await sb();
  const [owners, agreements, props, bookings, expenses, statements, settings, payAcc, compliance] = await Promise.all([
    db.from("owners").select("*").eq("organization_id", orgId).is("archived_at", null).order("name"),
    db.from("owner_agreements").select("*").eq("organization_id", orgId),
    db.from("properties").select("*").eq("organization_id", orgId),
    db
      .from("bookings")
      .select("id,confirmation_code,property_id,channel,check_in,check_out,nights,status,kind,accommodation_amount,cleaning_fee,extra_fees,discount_amount,tax_amount,total_amount,channel_commission,adults,children,guest:guests(full_name)")
      .eq("organization_id", orgId),
    db.from("expenses").select("*").eq("organization_id", orgId),
    db.from("owner_statements").select("owner_id,period_start,status").eq("organization_id", orgId),
    db.from("accounting_settings").select("*").eq("organization_id", orgId).maybeSingle(),
    db.from("payment_accounts").select("prices_include_vat").eq("organization_id", orgId).maybeSingle(),
    loadCompliance(),
  ]);

  const statementStatus: StatementStatusMap = {};
  for (const s of (statements.data ?? []) as Row[]) statementStatus[`${s.owner_id}:${s.period_start}`] = s.status as OwnerStatement["status"];

  const o = org.organization;
  const country = asCountry(o.country);
  return {
    mode: "live",
    today: isoDay(new Date()),
    statementStatus,
    compliance,
    lodgingTaxRules: lodgingTaxRules({ customRules: compliance.customRules }),
    settings: {
      orgName: o.name,
      orgNumber: o.org_number,
      country,
      currency: currencyFor(o.currency, country) as Currency,
      locale: (o as { locale?: string | null }).locale ?? null,
      vatRegistered: o.vat_registered,
      pricesIncludeVat: (payAcc.data as Row | null)?.prices_include_vat !== false,
      accounts: { ...DEFAULT_ACCOUNTS, ...(((settings.data as Row | null)?.accounts as object) ?? {}) },
    },
    owners: ((owners.data ?? []) as Row[]).map((r) => ownerFromRow(r, (agreements.data ?? []) as Row[])),
    properties: ((props.data ?? []) as Row[]).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      nickname: String(p.internal_name ?? p.name),
      country: asCountry(p.country),
      ...municipalityOf(p.municipality_code as string | null, p.municipality as string | null, p.city as string | null, asCountry(p.country)),
      registrationNumber: (p.registration_number as string) ?? null,
      ownerId: (p.owner_id as string) ?? null,
      image: (p.cover_image_url as string) ?? undefined,
    })),
    bookings: ((bookings.data ?? []) as Row[]).map((b) => ({
      id: String(b.id),
      code: String(b.confirmation_code),
      propertyId: String(b.property_id),
      guestName: ((b.guest as Row | null)?.full_name as string) ?? "Gjest",
      channel: (b.channel as AcctBooking["channel"]) ?? "other",
      checkIn: String(b.check_in),
      checkOut: String(b.check_out),
      nights: Number(b.nights),
      status: LIVE_STATUS[String(b.status)] ?? "confirmed",
      kind: (b.kind as AcctBooking["kind"]) ?? "reservation",
      accommodation: kr2minor(b.accommodation_amount) - kr2minor(b.discount_amount),
      cleaningFee: kr2minor(b.cleaning_fee),
      extraFees: kr2minor(b.extra_fees),
      taxes: kr2minor(b.tax_amount),
      total: kr2minor(b.total_amount),
      channelFee: kr2minor(b.channel_commission),
      guests: Math.max(1, Number(b.adults ?? 1) + Number(b.children ?? 0)),
    })),
    expenses: ((expenses.data ?? []) as Row[]).map((e) => ({
      id: String(e.id),
      date: String(e.incurred_on),
      propertyId: (e.property_id as string) ?? null,
      category: (e.category as ExpenseCategory) ?? "other",
      description: String(e.description),
      vendor: (e.vendor as string) ?? undefined,
      amount: kr2minor(e.amount),
      vatAmount: kr2minor(e.vat_amount),
      billableToOwner: Boolean(e.billable_to_owner),
      hasReceipt: Boolean(e.receipt_url),
    })),
  };
}

// ---------------------------------------------------------------------------
// Offentlig API
// ---------------------------------------------------------------------------

export async function loadAccounting(): Promise<LoadedAccounting> {
  if (isSupabaseConfigured) return loadLive();
  // Demo: eiendommer, gjester og bookinger fra det felles datalaget (så nye bookinger fra dashboardet
  // kommer med i oppgjøret). Eiere, avtaler, oppgjørsstatus og utgifter ligger i regnskapets egen demotilstand.
  // Live-modus spør Supabase direkte (over), fordi regnskapet trenger felt datalaget ikke eksponerer
  // (municipality_code, kind, extra_fees, discount_amount).
  const s = demoState();
  const repo = await getRepo();
  const [props, bookings, guests, snapshot, compliance] = await Promise.all([repo.listProperties(), repo.listBookings(), repo.listGuests(), repo.snapshot().catch(() => null), loadCompliance().catch(() => ({ ...EMPTY_COMPLIANCE }))]);
  // Land og valuta følger demo-organisasjonen (kan endres under Innstillinger).
  const country = asCountry(snapshot?.org.country ?? s.settings.country);
  const currency = currencyFor(snapshot?.org.currency, country) as Currency;
  const guestNames = new Map(guests.map((g2) => [g2.id, g2.name]));
  return {
    mode: "demo",
    today: isoDay(new Date()),
    statementStatus: { ...s.statementStatus },
    compliance,
    lodgingTaxRules: lodgingTaxRules({ customRules: compliance.customRules }),
    settings: { ...s.settings, orgName: snapshot?.org.name ?? s.settings.orgName, country, currency, locale: snapshot?.org.locale ?? null },
    owners: s.owners.map((o) => ({ ...o, agreement: { ...o.agreement } })),
    properties: props.map((p) => fromAppProperty(p, s.propertyOwner, true)),
    bookings: bookings.map((b) => fromAppBooking(b, (id) => guestNames.get(id))),
    expenses: [...s.expenses],
  };
}

export async function saveOwner(input: OwnerInput): Promise<string> {
  if (!isSupabaseConfigured) {
    const s = demoState();
    let owner = input.id ? s.owners.find((o) => o.id === input.id) : undefined;
    if (!owner) {
      owner = {
        id: `o${++s.seq}`,
        name: input.name,
        kind: input.kind,
        email: null,
        phone: null,
        orgNumber: null,
        bankAccount: null,
        address: null,
        portalAccess: false,
        vatRegistered: false,
        agreement: { ...demoOwners()[4].agreement, validFrom: isoDay(new Date()) },
        createdAt: isoDay(new Date()),
      };
      s.owners.push(owner);
    }
    Object.assign(owner, { name: input.name, kind: input.kind, email: input.email, phone: input.phone, orgNumber: input.orgNumber, bankAccount: input.bankAccount, address: input.address, vatRegistered: input.vatRegistered });
    if (input.propertyIds) {
      for (const [pid, oid] of Object.entries(s.propertyOwner)) if (oid === owner.id && !input.propertyIds.includes(pid)) s.propertyOwner[pid] = null;
      for (const pid of input.propertyIds) s.propertyOwner[pid] = owner.id;
    }
    return owner.id;
  }
  const org = await getCurrentOrg();
  if (!org) throw new Error("Ingen organisasjon");
  const db = await sb();
  const row = {
    organization_id: org.organization.id,
    name: input.name,
    kind: input.kind,
    email: input.email,
    phone: input.phone,
    org_number: input.orgNumber,
    bank_account: input.bankAccount,
    address: input.address,
    vat_registered: input.vatRegistered,
  };
  const res = input.id
    ? await db.from("owners").update(row).eq("id", input.id).select("id").single()
    : await db.from("owners").insert(row).select("id").single();
  if (res.error) throw new Error(res.error.message);
  const id = String((res.data as Row).id);
  if (input.propertyIds) {
    await db.from("properties").update({ owner_id: null }).eq("owner_id", id).not("id", "in", `(${input.propertyIds.join(",") || "00000000-0000-0000-0000-000000000000"})`);
    if (input.propertyIds.length) await db.from("properties").update({ owner_id: id }).in("id", input.propertyIds);
  }
  if (!input.id) await db.from("owner_agreements").insert({ organization_id: org.organization.id, owner_id: id });
  return id;
}

export async function saveAgreement(ownerId: string, a: OwnerAgreement): Promise<void> {
  if (!isSupabaseConfigured) {
    const owner = demoState().owners.find((o) => o.id === ownerId);
    if (!owner) throw new Error("Fant ikke eier");
    owner.agreement = { ...a };
    return;
  }
  const org = await getCurrentOrg();
  if (!org) throw new Error("Ingen organisasjon");
  const db = await sb();
  const { error } = await db.from("owner_agreements").upsert(
    {
      organization_id: org.organization.id,
      owner_id: ownerId,
      valid_from: a.validFrom,
      model: a.model,
      commission_percent: a.commissionPercent,
      commission_base: a.commissionBase,
      cleaning_fee_to: a.cleaningFeeTo,
      channel_fees_borne_by: a.channelFeesBorneBy,
      expense_markup_percent: a.expenseMarkupPercent,
      monthly_fee: a.monthlyFee / 100,
      recognition: a.recognition,
      payout_day: a.payoutDay,
      notes: a.notes ?? null,
    },
    { onConflict: "owner_id,valid_from" },
  );
  if (error) throw new Error(error.message);
}

export async function setPortalAccess(ownerId: string, on: boolean): Promise<void> {
  if (!isSupabaseConfigured) {
    const owner = demoState().owners.find((o) => o.id === ownerId);
    if (owner) owner.portalAccess = on;
    return;
  }
  const db = await sb();
  const { error } = await db.from("owners").update({ portal_access: on, portal_invited_at: on ? new Date().toISOString() : null }).eq("id", ownerId);
  if (error) throw new Error(error.message);
}

export async function setStatementStatus(statement: OwnerStatement, status: OwnerStatement["status"]): Promise<void> {
  if (!isSupabaseConfigured) {
    demoState().statementStatus[statement.id] = status;
    return;
  }
  const org = await getCurrentOrg();
  const user = await getUser();
  if (!org) throw new Error("Ingen organisasjon");
  const db = await sb();
  const t = statement.totals;
  const now = new Date().toISOString();
  const { error } = await db.from("owner_statements").upsert(
    {
      organization_id: org.organization.id,
      owner_id: statement.ownerId,
      period_start: statement.period.from,
      period_end: statement.period.to,
      status,
      revenue: t.revenue / 100,
      channel_fees: t.channelFees / 100,
      commission: t.commission / 100,
      commission_vat: t.commissionVat / 100,
      monthly_fee: (t.monthlyFee + t.monthlyFeeVat) / 100,
      expenses: t.expenses / 100,
      payout: t.payout / 100,
      payout_date: statement.payoutDate,
      snapshot: status === "draft" ? null : statement,
      ...(status === "approved" ? { approved_at: now, approved_by: user?.id ?? null } : {}),
      ...(status === "sent" ? { sent_at: now } : {}),
      ...(status === "paid" ? { paid_at: now } : {}),
    },
    { onConflict: "owner_id,period_start" },
  );
  if (error) throw new Error(error.message);
}

export async function addExpense(input: ExpenseInput): Promise<string> {
  if (!isSupabaseConfigured) {
    const s = demoState();
    const id = `x${++s.seq}`;
    s.expenses.unshift({ ...input, id });
    return id;
  }
  const org = await getCurrentOrg();
  const user = await getUser();
  if (!org) throw new Error("Ingen organisasjon");
  const db = await sb();
  const { data, error } = await db
    .from("expenses")
    .insert({
      organization_id: org.organization.id,
      property_id: input.propertyId,
      category: input.category,
      description: input.description,
      vendor: input.vendor ?? null,
      amount: input.amount / 100,
      vat_amount: input.vatAmount / 100,
      incurred_on: input.date,
      billable_to_owner: input.billableToOwner,
      created_by: user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return String((data as Row).id);
}

export async function deleteExpense(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const s = demoState();
    s.expenses = s.expenses.filter((e) => e.id !== id);
    return;
  }
  const db = await sb();
  const { error } = await db.from("expenses").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Eierportal
// ---------------------------------------------------------------------------

export interface PortalContext {
  mode: "demo" | "live";
  owner: Owner;
  /** Demo: alle eiere kan velges for å vise portalen. */
  switchable: { id: string; name: string }[];
}

/** Hvilken eier ser portalen? Demo: ?eier=… eller cookie; live: eieren knyttet til innlogget bruker. */
export async function getPortalOwner(requested?: string | null): Promise<PortalContext | null> {
  if (!isSupabaseConfigured) {
    const s = demoState();
    const jar = await cookies();
    const id = requested ?? jar.get("fj_eier")?.value ?? "o1";
    const owner = s.owners.find((o) => o.id === id) ?? s.owners[0];
    return { mode: "demo", owner: { ...owner }, switchable: s.owners.map((o) => ({ id: o.id, name: o.name })) };
  }
  const user = await getUser();
  if (!user) return null;
  const db = await sb();
  const { data: rows } = await db.from("owners").select("*").eq("user_id", user.id).eq("portal_access", true).is("archived_at", null);
  const row = ((rows ?? []) as Row[]).find((r) => r.id === requested) ?? ((rows ?? []) as Row[])[0];
  if (!row) return null;
  const { data: agr } = await db.from("owner_agreements").select("*").eq("owner_id", row.id);
  return { mode: "live", owner: ownerFromRow(row, (agr ?? []) as Row[]), switchable: [] };
}

/** Låste oppgjør (sendt/betalt) for eierportalen i live-modus. */
export async function listSentStatements(ownerId: string): Promise<OwnerStatement[]> {
  if (!isSupabaseConfigured) return [];
  const db = await sb();
  const { data } = await db.from("owner_statements").select("snapshot,status").eq("owner_id", ownerId).in("status", ["sent", "paid"]).order("period_start", { ascending: false });
  return ((data ?? []) as Row[]).filter((r) => r.snapshot).map((r) => ({ ...(r.snapshot as OwnerStatement), status: r.status as OwnerStatement["status"] }));
}

export interface PortalData {
  properties: AcctProperty[];
  bookings: AcctBooking[];
  /** Oppgjør eieren kan se (sendt/betalt), nyeste først. */
  statements: OwnerStatement[];
  /** Foreløpig oppgjør for inneværende måned (bare demo; i live krever det forvalters mva-status). */
  estimate: OwnerStatement | null;
  orgName: string;
  orgNumber: string | null;
  /** Forvalterens valuta og land (for beløp og mva på honorar). */
  currency: Currency;
  country: Country;
  /** Organisasjonens språk når det er kjent (ellers brukes landets språk). */
  locale: string | null;
  today: string;
}

/** Data til eierportalen. Gjestenavn kuttes til fornavn. */
export async function loadPortalData(owner: Owner): Promise<PortalData> {
  const firstName = (b: AcctBooking): AcctBooking => ({ ...b, guestName: b.guestName.split(/\s+/)[0] || "Gjest" });
  const { computeOwnerStatement } = await import("./statement");
  const { recentMonths } = await import("./period");
  if (!isSupabaseConfigured) {
    const data = await loadAccounting();
    const properties = data.properties.filter((p) => p.ownerId === owner.id);
    const ids = new Set(properties.map((p) => p.id));
    const bookings = data.bookings.filter((b) => ids.has(b.propertyId)).map(firstName);
    const compute = (period: ReturnType<typeof recentMonths>[number]) =>
      computeOwnerStatement({ owner, period, properties: data.properties, bookings, expenses: data.expenses, managerVatRegistered: data.settings.vatRegistered, country: data.settings.country, status: data.statementStatus[`${owner.id}:${period.from}`] ?? "draft" });
    const months = recentMonths(data.today, 12);
    return {
      properties,
      bookings,
      statements: months.map(compute).filter((s) => s.status === "sent" || s.status === "paid"),
      estimate: compute(months[0]),
      orgName: data.settings.orgName,
      orgNumber: data.settings.orgNumber,
      currency: data.settings.currency,
      country: data.settings.country,
      locale: data.settings.locale ?? null,
      today: data.today,
    };
  }
  const db = await sb();
  const { data: props } = await db.from("properties").select("id,name,internal_name,country,municipality_code,city,owner_id,cover_image_url").eq("owner_id", owner.id);
  const propRows = (props ?? []) as Row[];
  const ids = propRows.map((p) => String(p.id));
  const { data: bks } = ids.length
    ? await db.from("bookings").select("id,confirmation_code,property_id,channel,check_in,check_out,nights,status,kind,accommodation_amount,cleaning_fee,extra_fees,discount_amount,tax_amount,total_amount,channel_commission").in("property_id", ids)
    : { data: [] };
  // v2 gir også valuta og land; faller tilbake til den første funksjonen før migrasjonen er kjørt.
  const v2 = await db.rpc("owner_portal_org_v2", { p_owner: owner.id });
  const { data: orgRows } = v2.error ? await db.rpc("owner_portal_org", { p_owner: owner.id }) : v2;
  const org = ((orgRows ?? []) as Row[])[0] ?? null;
  const orgCountry = asCountry((org as Row | null)?.country);
  return {
    properties: propRows.map((p) => ({
      id: String(p.id),
      name: String(p.name),
      nickname: String(p.name),
      country: asCountry(p.country),
      municipalityCode: (p.municipality_code as string) ?? null,
      municipality: (p.city as string) ?? null,
      ownerId: owner.id,
      image: (p.cover_image_url as string) ?? undefined,
    })),
    bookings: ((bks ?? []) as Row[]).map((b) => ({
      id: String(b.id),
      code: String(b.confirmation_code),
      propertyId: String(b.property_id),
      guestName: "Gjest",
      channel: (b.channel as AcctBooking["channel"]) ?? "other",
      checkIn: String(b.check_in),
      checkOut: String(b.check_out),
      nights: Number(b.nights),
      status: LIVE_STATUS[String(b.status)] ?? "confirmed",
      kind: (b.kind as AcctBooking["kind"]) ?? "reservation",
      accommodation: kr2minor(b.accommodation_amount) - kr2minor(b.discount_amount),
      cleaningFee: kr2minor(b.cleaning_fee),
      extraFees: kr2minor(b.extra_fees),
      taxes: kr2minor(b.tax_amount),
      total: kr2minor(b.total_amount),
      channelFee: kr2minor(b.channel_commission),
    })),
    statements: await listSentStatements(owner.id),
    estimate: null,
    orgName: String((org as Row | null)?.name ?? "Forvalter"),
    orgNumber: ((org as Row | null)?.org_number as string) ?? null,
    currency: currencyFor((org as Row | null)?.currency as string | null, orgCountry) as Currency,
    country: orgCountry,
    locale: ((org as Row | null)?.locale as string | undefined) ?? null,
    today: isoDay(new Date()),
  };
}

/** Hvem ser på et eieroppgjør: forvalter (kan se alt) eller eieren selv (bare sendte). */
export async function statementAccess(ownerId: string): Promise<"manager" | "owner" | null> {
  if (!isSupabaseConfigured) return "manager";
  const org = await getCurrentOrg();
  if (org && (org.role === "owner" || org.role === "admin" || org.role === "manager")) {
    const db = await sb();
    const { data } = await db.from("owners").select("id").eq("id", ownerId).eq("organization_id", org.organization.id).maybeSingle();
    if (data) return "manager";
  }
  const portal = await getPortalOwner(ownerId);
  return portal?.owner.id === ownerId ? "owner" : null;
}
