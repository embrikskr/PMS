"use server";
/**
 * Massehandlinger i kalenderen. Planen regnes ut på serveren fra ferske data
 * (bookede netter hoppes over) og lagres i ett kall til datalaget.
 */
import { addDays } from "date-fns";
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { toDay } from "@/lib/data/dates";
import { reportError } from "@/lib/observability";
import { requirePermission } from "@/lib/auth";
import { getLocale } from "@/i18n/server";
import { calendarText } from "@/i18n/messages/app/calendar";
import { planBulk, validateBulk, type BulkAction, type BulkSelection } from "./bulk";

export type BulkResult = { ok: true; applied: number; skippedBooked: number } | { ok: false; error: string };

const ACTIONS = new Set(["block", "open", "price", "adjust", "minStay", "reset"]);

export async function bulkCalendarAction(selection: BulkSelection, action: BulkAction): Promise<BulkResult> {
  // Feilmeldingene vises i kalenderen: bruk dashbordspråket.
  const locale = await getLocale();
  const t = calendarText[locale];
  try {
    if (
      !selection ||
      !Array.isArray(selection.propertyIds) ||
      !selection.propertyIds.every((x) => typeof x === "string" && x.length > 0 && x.length < 100) ||
      typeof selection.from !== "string" ||
      typeof selection.to !== "string" ||
      !action ||
      !ACTIONS.has(action.type)
    ) {
      return { ok: false, error: t.bulk.invalidSelection };
    }
    const invalid = validateBulk(selection, action, locale);
    if (invalid) return { ok: false, error: invalid };

    // Stenge og åpne kan alle som kan endre bookinger. Pris, minimum netter og nullstilling er prisstyring.
    await requirePermission(action.type === "block" || action.type === "open" ? "bookings.write" : "pricing.manage");

    const repo = await getRepo();
    const from = toDay(selection.from);
    const toExclusive = addDays(toDay(selection.to), 1);
    const [properties, bookings, calendar] = await Promise.all([
      repo.listProperties(),
      repo.listBookings({ from, to: toExclusive }),
      repo.getCalendar(from, toExclusive),
    ]);
    const plan = planBulk({ selection, action, properties, bookings, calendar });
    if (plan.changes.length) await repo.setCalendarBulk(plan.changes);
    revalidatePath("/app", "layout");
    return { ok: true, applied: plan.applied, skippedBooked: plan.skippedBooked };
  } catch (err) {
    // redirect() fra requireOrg må boble videre
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    void reportError(err, { area: "other", action: "bulkCalendar" });
    return { ok: false, error: err instanceof Error ? err.message : t.saveFailed };
  }
}
