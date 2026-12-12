import { headers } from "next/headers";
import { requireOrg } from "@/lib/auth";
import { readChannelConfig } from "@/lib/channels/config";
import { buildOverview, type ChannelOverview } from "@/lib/channels/manage";
import { ensureDemoExamples, getChannelStore, isChannelDemo, syncIfStale } from "@/lib/channels/server";
import { getRepo } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { siteUrl } from "@/lib/supabase/env";
import { channelAccess } from "./access";
import { ChannelsClient } from "./ChannelsClient";

export const dynamic = "force-dynamic";

/** Adressen appen nås på akkurat nå, så eksportadressen blir riktig også på forhåndsvisninger. */
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return siteUrl();
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.|\[::1\])/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

export default async function ChannelsPage() {
  const access = (await channelAccess()) ?? (await requireOrg().then(() => channelAccess()));
  if (!access) return null;

  let overview: ChannelOverview | null = null;
  let missingUnits: string[] = [];
  try {
    await ensureDemoExamples();
    // Reserve for cron: start synk i bakgrunnen hvis noe er eldre enn 15 minutter.
    syncIfStale(access.orgId);
    const properties = await (await getRepo()).listProperties();
    missingUnits = properties.filter((p) => !p.unitId).map((p) => p.name);
    overview = await buildOverview(
      getChannelStore(),
      access.orgId,
      properties.filter((p) => p.unitId).map((p) => ({ id: p.id, unitId: p.unitId!, name: p.name })),
      { createExportTokens: access.canManage },
    );
    // Adressene er hemmelige: andre enn eier og admin ser bare hvilken tjeneste kalenderen kommer fra.
    if (!access.canManage) {
      for (const p of overview.properties) {
        p.exportToken = null;
        for (const c of p.connections) c.url = c.url ? hostOf(c.url) : null;
      }
    }
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    await reportError(err, { area: "channels", step: "page" });
  }

  const base = await origin();
  return (
    <ChannelsClient
      overview={overview}
      canManage={access.canManage}
      demo={isChannelDemo}
      origin={base}
      localOrigin={/\/\/(localhost|127\.|\[::1\])/.test(base)}
      channexEnabled={readChannelConfig().channex.enabled}
      missingUnits={missingUnits}
    />
  );
}
