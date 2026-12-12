import { releaseExpiredHolds } from "@/lib/booking/holds";
import { reportError } from "@/lib/observability";
import { isCronAuthorized } from "@/lib/server/cron";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Frigir datoer fra reservasjoner som ikke ble betalt innen fristen. Kall hvert 5. minutt med
 * `Authorization: Bearer $CRON_SECRET`. Trygt å kalle ofte. (Ryddingen skjer også hver gang
 * noen sjekker ledighet, så cron er sikkerhetsnettet for enheter ingen ser på.)
 */
async function run(req: Request) {
  // Lokalt i demomodus uten hemmelighet er ruten åpen, ellers kreves CRON_SECRET.
  const demoLocal = !process.env.CRON_SECRET && !isSupabaseConfigured && process.env.NODE_ENV !== "production";
  if (!demoLocal && !isCronAuthorized(req)) return Response.json({ error: "Ikke autorisert" }, { status: 401 });
  try {
    const released = await releaseExpiredHolds();
    return Response.json({ released });
  } catch (err) {
    await reportError(err, { area: "cron", job: "booking-holds" });
    return Response.json({ error: "Feilet" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
