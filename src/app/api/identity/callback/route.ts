import { features } from "@/lib/features";
import { appUrl } from "@/lib/payments/config";
import { completeVerification } from "@/lib/identity/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Retur fra BankID-megleren (OIDC redirect_uri). Sender gjesten tilbake til verifiseringssiden. */
export async function GET(req: Request) {
  if (!features.idCheck) return Response.json({ error: "ID-sjekk er slått av" }, { status: 404 });
  const q = new URL(req.url).searchParams;
  try {
    const v = await completeVerification({ code: q.get("code"), state: q.get("state"), error: q.get("error"), errorDescription: q.get("error_description") });
    return Response.redirect(`${appUrl()}/verifiser/${v.token}`, 303);
  } catch (err) {
    console.error("[id-callback]", err);
    return Response.redirect(`${appUrl()}/verifiser/feil`, 303);
  }
}
