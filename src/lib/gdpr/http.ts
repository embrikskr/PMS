import "server-only";

import { NextResponse } from "next/server";
import { reportError } from "@/lib/observability";
import { GdprError } from "./index";

/** Gjør feil om til JSON-svar. Ukjente feil rapporteres og gir 500 uten detaljer. */
export function gdprErrorResponse(err: unknown): Response {
  if (err instanceof GdprError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  reportError(err, { area: "other", where: "gdpr.route" });
  return NextResponse.json({ error: "Noe gikk galt. Prøv igjen.", code: "failed" }, { status: 500 });
}

/** JSON som nedlastbar fil. Aldri mellomlagret. */
export function jsonDownload(data: unknown, filename: string): Response {
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

/** Avviser skrivekall fra andre nettsteder (CSRF). Uten Origin-hode slipper kallet gjennom. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
