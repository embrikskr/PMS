/**
 * Kontaktskjemaet på vertens nettside: validering, honningkrukke og enkel rate limit.
 * Ren logikk; selve sendingen ligger i src/app/s/[site]/kontakt/actions.ts.
 */
export interface ContactInput {
  name: string;
  email: string;
  phone: string;
  message: string;
  /** Skjult felt som mennesker ikke ser. Utfylt = robot. */
  trap: string;
}

export type ContactCheck = { ok: true; value: Omit<ContactInput, "trap"> } | { ok: false; reason: "bot" | "invalid" };

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim().slice(0, max) : "");

export function checkContactInput(raw: Partial<Record<keyof ContactInput, unknown>>): ContactCheck {
  if (typeof raw.trap === "string" && raw.trap.trim()) return { ok: false, reason: "bot" };
  const name = line(raw.name, 100);
  const email = line(raw.email, 200);
  const phone = line(raw.phone, 40);
  const message = typeof raw.message === "string" ? raw.message.trim().slice(0, 4000) : "";
  if (name.length < 2 || !EMAIL.test(email) || message.length < 5) return { ok: false, reason: "invalid" };
  return { ok: true, value: { name, email, phone, message } };
}

/** Glidende vindu i minnet. Holder for å stoppe enkel spam; ikke en erstatning for WAF. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number) {}
  /** true = slipp gjennom (og tell forsøket). */
  allow(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (!v.some((t) => now - t < this.windowMs)) this.hits.delete(k);
    return true;
  }
}

export function contactEmailText(input: { siteName: string; name: string; email: string; phone: string; message: string }): string {
  return [
    `Ny melding fra kontaktskjemaet på nettsiden til ${input.siteName}.`,
    "",
    `Navn: ${input.name}`,
    `E-post: ${input.email}`,
    ...(input.phone ? [`Telefon: ${input.phone}`] : []),
    "",
    input.message,
    "",
    "Svar på denne e-posten for å svare gjesten direkte.",
  ].join("\n");
}
