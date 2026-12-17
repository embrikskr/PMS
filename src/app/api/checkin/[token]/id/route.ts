import { overLimit } from "@/lib/booking/limits";
import { handleCheckinError, json, readBody } from "@/lib/checkin/http";
import { CheckinError, startIdCheck } from "@/lib/checkin/service";
import { isGuestLang } from "@/lib/guest-lang";

export const runtime = "nodejs";

/** Gjesten starter ID-sjekken. Svar: { redirectUrl } til Stripe (eller demo). */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    // Hver økt koster penger hos Stripe: ikke la noen starte hundrevis.
    if (overLimit(`checkin-id:${token}`, 8, 3_600_000)) throw new CheckinError("For mange forsøk. Vent litt og prøv igjen.", 429);
    const { lang } = await readBody<{ lang?: string }>(req).catch(() => ({ lang: undefined }));
    return json(await startIdCheck(token, isGuestLang(lang) ? lang : "nb"));
  } catch (err) {
    return handleCheckinError(err);
  }
}
