"use server";

import { revalidatePath } from "next/cache";
import { canManage, requireOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { parseMonth } from "./period";
import * as source from "./source";
import { computeOwnerStatement } from "./statement";
import type { AcctExpense, OwnerAgreement, OwnerStatement } from "./types";

async function guard() {
  if (!isSupabaseConfigured) return;
  const org = await requireOrg();
  if (!canManage(org.role)) throw new Error("Bare eier, admin eller leder kan endre økonomi.");
}

const refresh = () => {
  revalidatePath("/app/eiere", "layout");
  revalidatePath("/app/okonomi");
  revalidatePath("/eier", "layout");
};

function cleanAgreement(a: OwnerAgreement): OwnerAgreement {
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
  return {
    ...a,
    commissionPercent: clamp(a.commissionPercent, 0, 100),
    expenseMarkupPercent: clamp(a.expenseMarkupPercent, 0, 100),
    monthlyFee: Math.round(clamp(a.monthlyFee, 0, 100_000_000)),
    payoutDay: Math.round(clamp(a.payoutDay, 1, 28)),
    validFrom: /^\d{4}-\d{2}-\d{2}$/.test(a.validFrom) ? a.validFrom : new Date().toISOString().slice(0, 10),
    notes: a.notes?.slice(0, 2000),
  };
}

export async function saveAgreementAction(ownerId: string, agreement: OwnerAgreement) {
  await guard();
  await source.saveAgreement(ownerId, cleanAgreement(agreement));
  refresh();
  return { ok: true };
}

export async function saveOwnerAction(input: source.OwnerInput) {
  await guard();
  if (!input.name?.trim()) throw new Error("Navn mangler");
  const id = await source.saveOwner({ ...input, name: input.name.trim().slice(0, 200) });
  refresh();
  return { id };
}

export async function setPortalAccessAction(ownerId: string, on: boolean) {
  await guard();
  await source.setPortalAccess(ownerId, on);
  refresh();
  return { ok: true };
}

export async function setStatementStatusAction(ownerId: string, month: string, status: OwnerStatement["status"]) {
  await guard();
  const data = await source.loadAccounting();
  const owner = data.owners.find((o) => o.id === ownerId);
  if (!owner) throw new Error("Fant ikke eier");
  const period = parseMonth(month, data.today);
  const st = computeOwnerStatement({ owner, period, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: data.settings.vatRegistered, country: data.settings.country, status });
  await source.setStatementStatus(st, status);
  refresh();
  return { ok: true };
}

export async function addExpenseAction(input: Omit<AcctExpense, "id">) {
  await guard();
  if (!input.description?.trim() || !Number.isFinite(input.amount) || input.amount === 0) throw new Error("Beskrivelse og beløp må fylles ut");
  if (Math.abs(input.vatAmount) > Math.abs(input.amount)) throw new Error("Mva kan ikke være større enn beløpet");
  const id = await source.addExpense({ ...input, description: input.description.trim().slice(0, 500) });
  refresh();
  return { id };
}

export async function deleteExpenseAction(id: string) {
  await guard();
  await source.deleteExpense(id);
  refresh();
  return { ok: true };
}
