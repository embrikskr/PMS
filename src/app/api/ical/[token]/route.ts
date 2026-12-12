import { getChannelService } from "@/lib/channels/server";
import { exportCalendar } from "@/lib/channels/service";
import { reportError } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Offentlig iCal-eksport per enhet: /api/ical/<token>.ics
 * Adressen er hemmeligheten. Kalenderen inneholder bare opptatte datoer, aldri gjestedata.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/i, "");
  if (!/^[a-f0-9]{32,128}$/i.test(token)) return new Response("Ikke funnet", { status: 404 });

  let ics: string | null;
  try {
    ics = await exportCalendar(getChannelService(), token);
  } catch (err) {
    await reportError(err, { area: "channels", step: "export" });
    // 503 så kanalen prøver igjen og ikke tolker feilen som «ingen bookinger».
    return new Response("Midlertidig utilgjengelig", { status: 503, headers: { "retry-after": "600" } });
  }
  if (!ics) return new Response("Ikke funnet", { status: 404 });

  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="kalender.ics"',
      "cache-control": "private, max-age=300",
      "x-robots-tag": "noindex",
    },
  });
}
