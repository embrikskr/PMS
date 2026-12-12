"use server";

import { revalidatePath } from "next/cache";
import { canManage, requireOrg } from "@/lib/auth";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cleanChannelCollects, cleanCustomRule, cleanDayLimit, type CustomRuleInput } from "./compliance";
import * as store from "./compliance-store";
import type { ChannelCollects } from "./visitor-levy";

type Result = { ok: true; id?: string } | { ok: false; error: string };

async function guard() {
  if (!isSupabaseConfigured) return;
  const org = await requireOrg();
  if (!canManage(org.role)) throw new Error("Bare eier, admin eller leder kan endre regler og avgifter.");
}

const refresh = () => {
  revalidatePath("/app/regler");
  revalidatePath("/app/okonomi");
};

async function run(fn: () => Promise<string | void>): Promise<Result> {
  try {
    await guard();
    const id = await fn();
    refresh();
    return { ok: true, id: id || undefined };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Kunne ikke lagre.";
    // Valideringsfeil er forventet; andre feil rapporteres.
    if (!/^(Gi |Ukjent|Satsen|Prosent|Beløpet|Fra-dato|Til-dato|Kommunenummeret|Velg|Grensen|Bare )/.test(message)) void reportError(err, { area: "other" });
    return { ok: false, error: message };
  }
}

export async function saveDayLimitAction(propertyId: string, limit: number): Promise<Result> {
  return run(() => store.saveDayLimit(String(propertyId).slice(0, 80), cleanDayLimit(limit)));
}

export async function saveChannelCollectsAction(map: ChannelCollects): Promise<Result> {
  return run(() => store.saveChannelCollects(cleanChannelCollects(map)));
}

export async function saveCustomRuleAction(input: CustomRuleInput): Promise<Result> {
  return run(() => store.saveCustomRule(cleanCustomRule(input, input.id ?? "")));
}

export async function deleteCustomRuleAction(id: string): Promise<Result> {
  return run(() => store.deleteCustomRule(String(id)));
}
