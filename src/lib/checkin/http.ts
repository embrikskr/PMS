import { NextResponse } from "next/server";
import { reportError } from "@/lib/observability";
import { UnauthorizedError } from "@/lib/payments/auth";
import { CheckinError } from "./service";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleCheckinError(err: unknown) {
  if (err instanceof CheckinError) return json({ error: err.message, code: err.code }, err.status);
  if (err instanceof UnauthorizedError) return json({ error: err.message }, err.status);
  const e = err as { type?: string };
  if (e?.type?.startsWith?.("Stripe")) {
    void reportError(err, { area: "booking", step: "checkin.stripe", stripeType: e.type });
    return json({ error: "ID-sjekken kunne ikke startes. Prøv igjen om litt." }, 502);
  }
  void reportError(err, { area: "booking", step: "checkin" });
  return json({ error: "Noe gikk galt" }, 500);
}

export async function readBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new CheckinError("Ugyldig forespørsel");
  }
}
