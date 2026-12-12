"use server";
/**
 * Server actions for kanalsiden. Rollen sjekkes her: bare eier og admin kan koble til,
 * fjerne kalendere og bytte eksportadresse. Lesing og «Synk nå» er åpent for alle i organisasjonen.
 */
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import {
  connectCalendar,
  ICAL_CHANNELS,
  removeCalendar,
  rotateExportToken,
  syncConnections,
  type ICalChannel,
} from "@/lib/channels/manage";
import { ensureDemoExamples, getManageCtx } from "@/lib/channels/server";
import { reportError } from "@/lib/observability";
import { channelAccess } from "./access";

/**
 * `error` er enten en kode (nøklene i channelsText.errors) eller en feiltekst fra synken på norsk.
 * Kanalsiden oversetter begge med channelErrorText().
 */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const NO_ACCESS = "no_access";

async function run<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    const res = await fn();
    // Importerte opphold skal synes i kalenderen og på oversikten med en gang.
    if (res.ok) revalidatePath("/app", "layout");
    return res;
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    await reportError(err, { area: "channels", step: "action" });
    return { ok: false, error: "generic" };
  }
}

export async function connectCalendarAction(input: {
  propertyId: string;
  channel: string;
  url: string;
}): Promise<ActionResult<{ found: number; reservations: number; blocks: number; conflicts: number }>> {
  return run(async () => {
    const access = await channelAccess();
    if (!access) return { ok: false, error: "not_signed_in" };
    if (!access.canManage) return { ok: false, error: NO_ACCESS };
    if (!(ICAL_CHANNELS as readonly string[]).includes(input.channel)) return { ok: false, error: "pick_channel" };
    // Eiendommen slås opp med brukerens egen tilgang, så ingen kan koble kalendere til andres eiendommer.
    const property = await (await getRepo()).getProperty(String(input.propertyId));
    if (!property) return { ok: false, error: "property_not_found" };
    if (!property.unitId) return { ok: false, error: "property_no_unit" };
    await ensureDemoExamples();
    const res = await connectCalendar(getManageCtx(), {
      organizationId: access.orgId,
      propertyId: property.id,
      unitId: property.unitId,
      channel: input.channel as ICalChannel,
      url: String(input.url ?? ""),
    });
    if (!res.ok) return res;
    return { ok: true, data: { found: res.found, reservations: res.reservations, blocks: res.blocks, conflicts: res.conflicts } };
  });
}

export async function removeCalendarAction(connectionId: string): Promise<ActionResult<{ removed: number }>> {
  return run(async () => {
    const access = await channelAccess();
    if (!access) return { ok: false, error: "not_signed_in" };
    if (!access.canManage) return { ok: false, error: NO_ACCESS };
    const res = await removeCalendar(getManageCtx(), access.orgId, String(connectionId));
    return res.ok ? { ok: true, data: { removed: res.removed } } : res;
  });
}

/** Synker én kalender, eller alle i organisasjonen når ingen er oppgitt. */
export async function syncNowAction(
  connectionId?: string,
): Promise<ActionResult<{ connections: number; failed: number; created: number; updated: number; cancelled: number; conflicts: number; error: string | null }>> {
  return run(async () => {
    const access = await channelAccess();
    if (!access) return { ok: false, error: "not_signed_in" };
    await ensureDemoExamples();
    const ctx = getManageCtx();
    const all = await ctx.store.listConnections({ organizationId: access.orgId });
    const chosen = connectionId ? all.filter((c) => c.id === connectionId) : all;
    if (connectionId && chosen.length === 0) return { ok: false, error: "calendar_not_found" };
    const s = await syncConnections(ctx, chosen);
    return {
      ok: true,
      data: {
        connections: s.connections,
        failed: s.failed,
        created: s.created,
        updated: s.updated,
        cancelled: s.cancelled,
        conflicts: s.conflicts,
        error: s.results.find((r) => !r.ok)?.error ?? null,
      },
    };
  });
}

/** Lager ny eksportadresse for eiendommen. Den gamle slutter å virke. */
export async function rotateExportTokenAction(propertyId: string): Promise<ActionResult<{ token: string }>> {
  return run(async () => {
    const access = await channelAccess();
    if (!access) return { ok: false, error: "not_signed_in" };
    if (!access.canManage) return { ok: false, error: NO_ACCESS };
    const property = await (await getRepo()).getProperty(String(propertyId));
    if (!property?.unitId) return { ok: false, error: "property_not_found" };
    const token = await rotateExportToken(getManageCtx().store, access.orgId, property.unitId);
    return { ok: true, data: { token } };
  });
}
