/**
 * Skadedekning på direktebooking. Verten velger per organisasjon (og kan overstyre per eiendom):
 *   none    ingen
 *   fee     skadegebyr: fast beløp som egen linje i prisen, refunderes ikke
 *   deposit depositum som reservasjon på gjestens kort nær innsjekk (se deposits.ts)
 *
 * Bookingsiden kaller getDamageProtection(orgId, propertyId), legger `lines` til i prislinjene
 * før buildQuote(), og sender hele svaret videre som `damageProtection` til createPaymentRequest().
 */
import type { StayLineInput } from "@/lib/billing/tax";
import type { GuestLang } from "@/lib/guest-lang";
import { formatGuestMoney, payT } from "./i18n";
import { getPaymentStore } from "./store";
import type { DamageProtectionMode, DamageProtectionSetting, PaymentProtection } from "./types";

export interface DamageProtection {
  mode: DamageProtectionMode;
  /**
   * Linjer som legges til prisen. fee: én linje med kind "damage_fee" (inngår i totalen, følger
   * mva-satsen for overnatting, holdes utenfor besøksbidraget). deposit: én linje med kind
   * "deposit" (inngår IKKE i totalen, havner i quote.depositTotal). none: tom.
   */
  lines: StayLineInput[];
  /** Satt når mode er "deposit". Beløp i øre. */
  deposit: PaymentProtection["deposit"];
  /** Skadegebyret i øre slik verten har satt det (0 når mode ikke er "fee"). */
  feeAmount: number;
}

export const DEFAULT_HOLD_DAYS_BEFORE = 2;
export const DEFAULT_RELEASE_DAYS_AFTER = 3;
/** Øvre grenser, så verten ikke taster feil (øre). */
export const MAX_DAMAGE_FEE = 5_000_00;
export const MAX_DEPOSIT = 50_000_00;

const NONE: DamageProtection = { mode: "none", lines: [], deposit: null, feeAmount: 0 };

/** Ren funksjon: fra lagret innstilling til det bookingsiden og betalingen trenger. */
export function protectionFromSetting(s: DamageProtectionSetting | null | undefined, lang: GuestLang = "nb"): DamageProtection {
  if (!s || s.mode === "none") return NONE;
  const t = payT(lang);
  if (s.mode === "fee") {
    if (s.feeAmount <= 0) return NONE;
    return { mode: "fee", lines: [{ kind: "damage_fee", description: t.damageFeeLine, amount: s.feeAmount }], deposit: null, feeAmount: s.feeAmount };
  }
  if (s.depositAmount <= 0) return NONE;
  return {
    mode: "deposit",
    lines: [{ kind: "deposit", description: t.depositLine, amount: s.depositAmount }],
    deposit: { amount: s.depositAmount, holdDaysBefore: s.holdDaysBefore, releaseDaysAfter: s.releaseDaysAfter },
    feeAmount: 0,
  };
}

/**
 * Skadedekningen som gjelder for en eiendom: eiendommens egen innstilling hvis den finnes, ellers
 * organisasjonens standard, ellers ingen. `lang` styrer teksten på prislinjen.
 */
export async function getDamageProtection(orgId: string, propertyId?: string | null, lang: GuestLang = "nb"): Promise<DamageProtection> {
  const rows = await getPaymentStore().listProtectionSettings(orgId);
  const own = propertyId ? rows.find((r) => r.propertyId === propertyId) : undefined;
  return protectionFromSetting(own ?? rows.find((r) => r.propertyId === null), lang);
}

/** Forklaring gjesten ser før betaling, på gjestens språk. Tom liste når mode er "none". */
export function describeProtection(p: Pick<DamageProtection, "mode" | "deposit" | "feeAmount">, lang: GuestLang, currency: string): string[] {
  const t = payT(lang);
  if (p.mode === "fee" && p.feeAmount > 0) return [t.damageFeeInfo];
  if (p.mode === "deposit" && p.deposit) return [t.depositInfo(formatGuestMoney(p.deposit.amount, currency, lang), p.deposit.holdDaysBefore, p.deposit.releaseDaysAfter)];
  return [];
}

export interface ProtectionSettingInput {
  mode: DamageProtectionMode;
  feeAmount?: number;
  depositAmount?: number;
  holdDaysBefore?: number;
  releaseDaysAfter?: number;
}

/** Lagrer vertens valg. propertyId null = standard. input null på en eiendom = følg standarden. */
export async function setDamageProtection(orgId: string, propertyId: string | null, input: ProtectionSettingInput | null): Promise<void> {
  const store = getPaymentStore();
  if (input === null) {
    await store.deleteProtectionSetting(orgId, propertyId);
    return;
  }
  if (!["none", "fee", "deposit"].includes(input.mode)) throw new Error("Ukjent valg for skadedekning");
  const int = (v: unknown, max: number) => {
    const n = Math.round(Number(v) || 0);
    if (n < 0 || n > max) throw new Error("Beløpet er utenfor tillatt område");
    return n;
  };
  const feeAmount = int(input.feeAmount, MAX_DAMAGE_FEE);
  const depositAmount = int(input.depositAmount, MAX_DEPOSIT);
  if (input.mode === "fee" && feeAmount <= 0) throw new Error("Skadegebyret må være større enn null");
  if (input.mode === "deposit" && depositAmount <= 0) throw new Error("Depositumet må være større enn null");
  await store.saveProtectionSetting({
    organizationId: orgId,
    propertyId,
    mode: input.mode,
    feeAmount,
    depositAmount,
    // Kortreservasjoner varer normalt bare ca. 7 dager, så den legges tett på innsjekk.
    holdDaysBefore: Math.max(0, Math.min(6, Math.round(Number(input.holdDaysBefore ?? DEFAULT_HOLD_DAYS_BEFORE)))),
    releaseDaysAfter: Math.max(0, Math.min(14, Math.round(Number(input.releaseDaysAfter ?? DEFAULT_RELEASE_DAYS_AFTER)))),
  });
}

/** Standard og overstyringer per eiendom, til innstillingssiden. */
export async function listDamageProtectionSettings(orgId: string): Promise<{ default: DamageProtectionSetting | null; overrides: Record<string, DamageProtectionSetting> }> {
  const rows = await getPaymentStore().listProtectionSettings(orgId);
  const overrides: Record<string, DamageProtectionSetting> = {};
  for (const r of rows) if (r.propertyId) overrides[r.propertyId] = r;
  return { default: rows.find((r) => r.propertyId === null) ?? null, overrides };
}
