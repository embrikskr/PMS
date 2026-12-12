import { createChannelService, exportCalendar } from "@/lib/channels/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Offentlig iCal-eksport per enhet/kanal: /api/ical/<token>.ics */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/i, "");
  if (!/^[a-f0-9]{32,128}$/i.test(token)) return new Response("Ikke funnet", { status: 404 });

  const ics = await exportCalendar(createChannelService(), token);
  if (!ics) return new Response("Ikke funnet", { status: 404 });

  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="kalender.ics"',
      "cache-control": "private, max-age=300",
    },
  });
}
