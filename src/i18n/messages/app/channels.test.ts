/** Tekstfilene for kanaler, nettside/direktebooking, integrasjoner, smartlås og hyttedrift. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { cabinErrorText, cabinText } from "./cabin";
import { channelErrorText, channelName, channelsText, conflictAdvice, conflictStayLabel } from "./channels";
import { integrationDetailText, integrationsText } from "./integrations";
import { lockErrorText, locksText } from "./locks";
import { siteBuilderText, siteErrorText } from "./site";

const RULES = { length: 6, allowZero: false, forbiddenPrefixes: ["12"] };

/** Flater ut et tekstobjekt til «sti → tekst». Funksjoner kalles med prøveverdier. */
function flatten(value: unknown, path = "", out: Record<string, string> = {}): Record<string, string> {
  if (typeof value === "string") out[path] = value;
  else if (typeof value === "function") {
    const fn = value as (...a: unknown[]) => unknown;
    out[path] = String(path.endsWith("rule") ? fn(RULES) : fn(2, 3, "x", "y"));
  } else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flatten(v, path ? `${path}.${k}` : k, out);
  else throw new Error(`Uventet verdi på ${path}`);
  return out;
}

const FORBIDDEN = /vipps|mobilepay|swish|autopilot|bankid/i;

describe.each([
  ["channels", channelsText],
  ["integrations", integrationsText],
  ["locks", locksText],
  ["cabin", cabinText],
  ["site", siteBuilderText],
] as const)("dashbordtekster: %s", (_name, text) => {
  const nb = flatten(text.nb);

  it.each(locales)("%s har nøyaktig samme nøkler som nb, uten tomme verdier", (locale) => {
    const flat = flatten(text[locale]);
    expect(Object.keys(flat).sort()).toEqual(Object.keys(nb).sort());
    for (const [key, value] of Object.entries(flat)) expect(value.trim(), `${locale}:${key}`).not.toBe("");
  });

  it.each(locales)("%s nevner ikke betalingsmåter eller funksjoner vi ikke tilbyr", (locale) => {
    for (const [key, value] of Object.entries(flatten(text[locale]))) expect(value, `${locale}:${key}`).not.toMatch(FORBIDDEN);
  });

  it("andre språk er faktisk oversatt (ikke kopi av norsk)", () => {
    for (const locale of locales.filter((l) => l !== "nb")) {
      const flat = flatten(text[locale]);
      const same = Object.keys(nb).filter((k) => flat[k] === nb[k]).length;
      expect(same / Object.keys(nb).length, locale).toBeLessThan(0.3);
    }
  });
});

/** Alle tekstliteraler gitt til `new <Klasse>("…")` i en kildefil. */
function thrown(file: string, cls: string): string[] {
  const src = readFileSync(file, "utf8");
  return [...src.matchAll(new RegExp(`new ${cls}\\("([^"]+)"`, "g"))].map((m) => m[1]);
}

describe("feil fra kanalsynken", () => {
  it("norsk er uendret, og nøklene i `stored` er den norske teksten", () => {
    for (const [key, value] of Object.entries(channelsText.nb.stored)) expect(value).toBe(key);
    expect(channelErrorText("nb", "Kalenderen er for stor")).toBe("Kalenderen er for stor");
  });

  it("alle faste feil fra iCal-hentingen har oversettelse", () => {
    const messages = [...thrown("src/lib/channels/ical/fetch.ts", "ICalFetchError"), ...thrown("src/lib/channels/ical/parse.ts", "ICalParseError")];
    expect(messages.length).toBeGreaterThan(8);
    for (const m of messages) expect(Object.keys(channelsText.nb.stored), m).toContain(m);
  });

  it("oversetter koder, faste feil og feil med tall i", () => {
    expect(channelErrorText("en", "no_access")).toBe(channelsText.en.errors.no_access);
    expect(channelErrorText("nb", "no_access")).toBe("Bare eier og administrator kan endre kalenderkoblinger.");
    expect(channelErrorText("sv", "Kalenderen er for stor")).toBe("Kalendern är för stor");
    expect(channelErrorText("en", "Kanalen finner ikke kalenderen (404). Lenken er trolig endret eller slettet hos kanalen.")).toMatch(/can't find the calendar \(404\)/);
    expect(channelErrorText("da", "Kanalen har problemer akkurat nå (503). Vi prøver igjen ved neste synk.")).toMatch(/\(503\)/);
    expect(channelErrorText("fi", "Kanalen svarte 302")).toBe("Kanava vastasi 302");
    expect(channelErrorText("en", "Eiendommen har allerede en kalender fra Airbnb. Fjern den først hvis du vil bytte adresse.")).toMatch(/calendar from Airbnb/);
    expect(channelErrorText("en", "Kalenderen fra kanalen var tom, men vi hadde 4 kommende opphold. Avlyser ikke automatisk.")).toMatch(/4 upcoming stays/);
    // Ukjent tekst vises som den er.
    expect(channelErrorText("en", "noe helt annet")).toBe("noe helt annet");
  });

  it("lager merkelapp og råd for konflikter på valgt språk", () => {
    const en = channelsText.en;
    expect(conflictStayLabel(en, { channel: "airbnb", origin: { type: "imported", via: "calendar" } })).toBe("Airbnb (calendar)");
    expect(conflictStayLabel(en, { channel: "direct", origin: { type: "booking", direct: true, code: "FJ1234" } })).toBe("Direct booking FJ1234");
    expect(conflictStayLabel(channelsText.nb, { channel: "booking", origin: { type: "booking", direct: false, code: null } })).toBe("Booking.com-booking");
    expect(conflictAdvice(en, ["double", "bookingCom"])).toBe(`${en.conflict.adviceDouble} ${en.conflict.adviceBookingCom}`);
    expect(channelName(en, "other")).toBe("Other calendar");
    expect(channelName(en, null)).toBe("Removed calendar");
  });
});

describe("feil fra smartlås og hyttedrift", () => {
  it("alle faste feil fra låstjenesten har oversettelse", () => {
    const messages = [
      ...thrown("src/lib/locks/service.ts", "LockError"),
      ...thrown("src/lib/locks/providers/seam.ts", "LockProviderError"),
      ...thrown("src/lib/locks/providers/nuki.ts", "LockProviderError"),
      ...thrown("src/app/api/locks/route.ts", "LockError"),
    ];
    expect(messages.length).toBeGreaterThan(6);
    for (const m of messages) expect(Object.keys(locksText.nb.serverErrors), m).toContain(m);
  });

  it("oversetter låsfeil, også regelen for koder og feil med detaljer fra leverandøren", () => {
    expect(lockErrorText("nb", "Fant ikke låsen")).toBe("Fant ikke låsen");
    expect(lockErrorText("en", "Fant ikke låsen")).toBe("Couldn't find the lock");
    expect(lockErrorText("sv", "Låsen avviste koden: code already exists")).toBe("Låset avvisade koden: code already exists");
    expect(lockErrorText("en", "Kunne ikke fjerne: Fant ikke koden")).toBe("Couldn't remove: Couldn't find the code");
    expect(lockErrorText("en", locksText.nb.rule(RULES))).toBe(locksText.en.rule(RULES));
    expect(lockErrorText("en", locksText.nb.rule({ length: 4, allowZero: true, forbiddenPrefixes: [] }))).toBe("The code must have 4 digits.");
    expect(lockErrorText("da", "seam er ikke satt opp på serveren")).toBe("seam er ikke sat op på serveren");
  });

  it("regelteksten på norsk er den samme som serveren lager", async () => {
    const { codeRuleText } = await import("@/lib/locks/service");
    for (const rules of [RULES, { length: 4, allowZero: true, forbiddenPrefixes: [] }, { length: 6, allowZero: false, forbiddenPrefixes: ["12", "0"] }]) {
      expect(locksText.nb.rule(rules)).toBe(codeRuleText({ rules } as Parameters<typeof codeRuleText>[0]));
    }
  });

  it("oversetter feil fra hyttedrift og lar ukjent tekst stå", () => {
    expect(cabinErrorText("en", "Ugyldig pris")).toBe("Invalid price");
    expect(cabinErrorText("fi", "noe annet")).toBe("noe annet");
  });

  it("norske enheter og vanntyper er de samme som i lib", async () => {
    const { UNIT_LABEL } = await import("@/lib/cabin/calc");
    const { WATER_LABEL } = await import("@/lib/cabin/types");
    expect(cabinText.nb.unit).toEqual(UNIT_LABEL);
    expect(cabinText.nb.water).toEqual(WATER_LABEL);
  });
});

describe("nettsidebygger og integrasjoner", () => {
  it("gir generell feil for ukjent kode", () => {
    expect(siteErrorText(siteBuilderText.en, "domain_taken")).toBe(siteBuilderText.en.errors.domain_taken);
    expect(siteErrorText(siteBuilderText.sv, "finnes-ikke")).toBe(siteBuilderText.sv.error);
    expect(siteErrorText(siteBuilderText.nb, null)).toBe("Noe gikk galt. Prøv igjen.");
  });

  it("lager statuslinjer med tall og navn", () => {
    expect(integrationDetailText(integrationsText.nb, { code: "ical_failed", failed: 1, total: 2 })).toBe("1 av 2 kalendere feilet ved siste synk.");
    expect(integrationDetailText(integrationsText.nb, { code: "ical_ok", total: 1 })).toBe("1 kalender koblet til.");
    expect(integrationDetailText(integrationsText.en, { code: "email_on", provider: "Resend" })).toBe("Sending via Resend.");
    expect(integrationDetailText(integrationsText.fi, { code: "demo" })).toBe(integrationsText.fi.detail.demo);
  });
});
