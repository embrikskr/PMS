import { NextResponse } from "next/server";
import { reportError } from "@/lib/observability";
import { parseLead } from "@/lib/leads/validate";
import { allowLead, clientIp } from "@/lib/leads/rate-limit";
import { submitLead } from "@/lib/leads/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 20_000;

/** Kontakt-, demo-, tilbuds- og partnerskjema fra nettsiden. */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return NextResponse.json({ error: "Skjemaet er for stort." }, { status: 413 });
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Ugyldig skjema." }, { status: 400 });
    }

    const parsed = parseLead(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error, field: parsed.field }, { status: 400 });
    // Honeypot: svar som om det gikk bra, uten å lagre eller sende noe.
    if (!parsed.lead) return NextResponse.json({ ok: true });

    if (!allowLead(clientIp(req))) {
      return NextResponse.json({ error: "Du har sendt mange skjema på kort tid. Vent noen minutter og prøv igjen." }, { status: 429 });
    }

    const locale = typeof (body as { locale?: unknown }).locale === "string" ? String((body as { locale: string }).locale).slice(0, 5) : null;
    const res = await submitLead(parsed.lead, { locale });
    if (!res.ok) {
      return NextResponse.json({ error: "Vi fikk ikke tatt imot skjemaet akkurat nå. Prøv igjen om litt, eller send oss en e-post." }, { status: 502 });
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    await reportError(err, { area: "other", where: "api.leads" });
    return NextResponse.json({ error: "Noe gikk galt. Prøv igjen om litt." }, { status: 500 });
  }
}
