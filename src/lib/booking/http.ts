import { NextResponse } from "next/server";
import { BookingError } from "./service";
import { PaymentError } from "@/lib/payments/service";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handle(err: unknown) {
  if (err instanceof BookingError || err instanceof PaymentError) return json({ error: err.message }, err.status);
  console.error("[booking]", err);
  return json({ error: "Noe gikk galt. Prøv igjen." }, 500);
}

const hits = new Map<string, number[]>();
/** Enkel begrensning per IP for offentlige skriveendepunkter. */
export function rateLimited(req: Request, max = 10, windowMs = 60_000): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}
