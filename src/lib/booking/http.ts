import { NextResponse } from "next/server";
import type { GuestLang } from "@/lib/guest-lang";
import { reportError } from "@/lib/observability";
import { PaymentError } from "@/lib/payments/service";
import { bt } from "./i18n";
import { clientIp, overLimit } from "./limits";
import { BookingError } from "./service";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handle(err: unknown, lang: GuestLang = "nb") {
  if (err instanceof BookingError) return json({ error: err.message, code: err.code }, err.status);
  if (err instanceof PaymentError) return json({ error: err.message }, err.status);
  void reportError(err, { area: "booking", step: "api" });
  return json({ error: bt(lang).errGeneric }, 500);
}

/** Begrensning per IP for offentlige skriveendepunkter. */
export function rateLimited(req: Request, max = 10, windowMs = 60_000, scope = "reserve"): boolean {
  return overLimit(`${scope}:ip:${clientIp(req)}`, max, windowMs);
}

/** Gjestens språk for API-kall: ?lang=, så cookie, så Accept-Language. */
export async function requestLang(req: Request, bodyLang?: unknown): Promise<GuestLang> {
  const { getGuestLang } = await import("@/lib/guest-lang");
  const q = new URL(req.url).searchParams.get("lang");
  return getGuestLang(typeof bodyLang === "string" && bodyLang ? bodyLang : q).catch(() => "nb" as const);
}
