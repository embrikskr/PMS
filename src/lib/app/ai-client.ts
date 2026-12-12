"use client";
/**
 * Klient for Los (AI). Kaller POST /api/ai ({ task, input } → { text, data? }).
 *
 * Ærlighet: feiler kallet eller AI ikke er satt opp, får ekte brukere en
 * tydelig beskjed (source "unavailable"), aldri et oppdiktet svar. Bare
 * demo-organisasjonen (ingen database) får enkle eksempler, merket source
 * "demo", og de er bygget på tallene som sendes inn, ikke på oppdiktede fakta.
 */
import { useCallback, useRef, useState } from "react";

export type AiTask = "reply" | "summary" | "pricing" | "listing" | "website" | "review" | "brief" | "chat" | "translate";

export interface AiResult {
  text: string;
  data?: Record<string, unknown>;
  /** ai = ekte svar. demo = eksempel i demomodus. unavailable = ikke noe svar (se error). */
  source: "ai" | "demo" | "unavailable";
  /** Forklaring på norsk når source er "unavailable". */
  error?: string;
  code?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Input = Record<string, any>;

/** Oppgaver der svaret bare vises (ikke settes inn i et tekstfelt): der viser vi forklaringen som tekst. */
const DISPLAY_ONLY: AiTask[] = ["brief", "summary", "pricing", "chat"];

function unavailable(task: AiTask, error: string, code?: string): AiResult {
  return { text: DISPLAY_ONLY.includes(task) ? error : "", source: "unavailable", error, code };
}

export async function askAi(task: AiTask, input: Input, opts: { refresh?: boolean } = {}): Promise<AiResult> {
  let res: Response;
  try {
    res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ task, input, ...(opts.refresh ? { refresh: true } : {}) }),
    });
  } catch {
    return unavailable(task, "Fikk ikke kontakt med AI-tjenesten. Prøv igjen.", "network");
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json: any = await res.json().catch(() => null);
  if (res.ok && typeof json?.text === "string" && json.text.trim()) return { text: json.text, data: json.data, source: "ai" };
  const code: string | undefined = json?.code;
  if (code === "ai_not_configured") {
    // Bare demo-organisasjonen får eksempler. Ekte brukere får beskjed om at AI ikke er satt opp.
    if (json?.demo === true) {
      const example = demoExample(task, input);
      if (example) return { ...example, source: "demo" };
    }
    return unavailable(task, "AI er ikke satt opp ennå.", code);
  }
  const message = typeof json?.error === "string" && json.error ? json.error : "AI-tjenesten svarte ikke. Prøv igjen.";
  return unavailable(task, message, code);
}

export function useAi(task: AiTask) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiResult | null>(null);
  const runs = useRef(0);
  const run = useCallback(
    async (input: Input) => {
      setLoading(true);
      try {
        // Morgenbriefen er lagret per dag. Første kall henter dagens, neste kall («Oppdater») lager en ny.
        const refresh = task === "brief" && runs.current > 0;
        runs.current += 1;
        const r = await askAi(task, input, { refresh });
        setResult(r);
        return r;
      } finally {
        setLoading(false);
      }
    },
    [task],
  );
  return { loading, result, run, setResult };
}

const first = (n?: string) => (n ?? "").split(" ")[0];

/** Enkel språkgjetning ut fra selve meldingen (gjestens profil kan være feil). */
export function detectLanguage(text: string, fallback = "nb") {
  const t = ` ${text.toLowerCase().replace(/[.,!?;:()"]/g, " ")} `;
  if (/ (hej|och|inte|väldigt|är|får vi) /.test(t)) return "sv";
  if (/ (hallo|wie|und|habt|nicht|ihr|wir|ist) /.test(t)) return "de";
  if (/ (bonjour|pouvons|nous|notre|après|merci|est) /.test(t)) return "fr";
  if (/ (hoi|het|een|niet|wij|bedankt) /.test(t)) return "nl";
  if (/ (hej|ikke|jeg|også) /.test(t) && / (af|hvad|meget|nogle) /.test(t)) return "da";
  if (/[æøå]| (hei|takk|vi|er|det|ikke|jeg) /.test(t)) return "nb";
  if (/ (hi|hello|the|is|we|our|can|what|thanks|you) /.test(t)) return "en";
  return fallback;
}

/**
 * Eksempler for demo-organisasjonen når AI ikke er koblet til. Bygger bare på
 * det som sendes inn: ingen oppdiktede koder, priser, navn eller hendelser.
 */
function demoExample(task: AiTask, i: Input): Omit<AiResult, "source"> | null {
  switch (task) {
    case "reply": {
      const lang: string = detectLanguage(i.message ?? "", i.guestLanguage ?? "nb");
      const name = first(i.guestName);
      const text =
        lang === "en"
          ? `Hi ${name}! Thanks for your message. I'll look into it and get back to you shortly.`
          : lang === "de"
            ? `Hallo ${name}! Danke für die Nachricht. Ich kümmere mich darum und melde mich in Kürze.`
            : lang === "sv"
              ? `Hej ${name}! Tack för meddelandet. Jag kollar upp det och återkommer snart.`
              : lang === "fr"
                ? `Bonjour ${name} ! Merci pour votre message. Je regarde cela et je reviens vers vous rapidement.`
                : `Hei ${name}! Takk for meldingen. Jeg ser på det og kommer tilbake til deg snart.`;
      return { text, data: { needsHost: true, language: lang, example: true } };
    }
    case "summary": {
      const b = i.booking ?? {};
      const paid = typeof b.paid === "number" && typeof b.total === "number" ? (b.paid >= b.total ? "Betaling er fullført." : "Betaling er ikke fullført.") : "";
      return {
        text: [
          `${first(i.guest?.name) || "Gjesten"} har booket ${b.nights ?? "?"} netter${b.channelName ? ` via ${b.channelName}` : ""}.`,
          typeof i.guest?.stays === "number" ? (i.guest.stays > 1 ? `Har bodd hos dere ${i.guest.stays} ganger.` : "Første opphold.") : "",
          b.notes ? `Notat: ${b.notes}.` : "",
          paid,
          "(Enkel oppsummering uten AI.)",
        ]
          .filter(Boolean)
          .join(" "),
      };
    }
    case "pricing": {
      const rate = Number(i.currentRate);
      const occ = Number(i.occupancyNext30);
      if (!Number.isFinite(rate) || !Number.isFinite(occ)) return null;
      const up = occ > 75;
      const suggested = Math.round((rate * (up ? 1.1 : 0.9)) / 50) * 50;
      return {
        text: `Eksempel uten AI: belegget neste 30 dager er ${occ} %. ${up ? `Det er høyt, så du kan vurdere å heve prisen til rundt ${suggested} kr.` : `Det er ledig kapasitet, så du kan vurdere å senke prisen til rundt ${suggested} kr.`}`,
        data: { rate: suggested, example: true },
      };
    }
    case "listing": {
      const p = i.property ?? {};
      if (!p.name) return null;
      const amenities: string[] = Array.isArray(p.amenities) ? p.amenities : [];
      return {
        text: [
          p.name,
          p.description ?? "",
          amenities.length ? `Fasiliteter: ${amenities.join(", ").toLowerCase()}.` : "",
          p.maxGuests && p.bedrooms ? `Plass til ${p.maxGuests} gjester fordelt på ${p.bedrooms} soverom.` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        data: { example: true },
      };
    }
    case "website": {
      const units: { city?: string }[] = i.units ?? [];
      const cities = [...new Set(units.map((u) => u.city).filter(Boolean))] as string[];
      const where = cities.length > 2 ? `${cities.slice(0, -1).join(", ")} og ${cities.at(-1)}` : cities.join(" og ");
      const name = i.business?.name ?? "oss";
      const data = {
        heroTitle: where ? `Steder å bo i ${where}` : "Book direkte hos oss",
        heroSubtitle: `${units.length} ${units.length === 1 ? "sted" : "steder"}${where ? ` i ${where}` : ""}. Book direkte hos ${name}.`,
        highlights: ["Book direkte hos verten", "Trygg betaling med kort", "Svar fra verten selv"],
        aboutText: `Vi i ${name} leier ut ${units.length} ${units.length === 1 ? "sted" : "steder"}${where ? ` i ${where}` : ""}. Har du spørsmål før eller under oppholdet, svarer vi selv.`,
        seoDescription: `Book overnatting${where ? ` i ${where}` : ""} direkte hos ${name}.`.slice(0, 155),
        example: true,
      };
      return { text: i.field === "aboutText" ? data.aboutText : data.heroSubtitle, data };
    }
    case "review": {
      const name = first(i.guestName);
      const en = i.language === "en";
      const good = Number(i.rating ?? 5) >= 4;
      return {
        text: en
          ? good
            ? `Thank you, ${name}! We're glad you enjoyed your stay and hope to welcome you back.`
            : `Thank you for the honest feedback, ${name}. We take it seriously and will follow up.`
          : good
            ? `Tusen takk, ${name}! Så hyggelig at dere hadde et fint opphold. Velkommen tilbake.`
            : `Takk for ærlig tilbakemelding, ${name}. Det tar vi på alvor og følger opp.`,
        data: { example: true },
      };
    }
    case "brief": {
      const n = (v: unknown) => (typeof v === "number" ? v : Array.isArray(v) ? v.length : 0);
      const parts = [
        `I dag har du ${n(i.arrivals)} innsjekk${n(i.arrivals) === 1 ? "" : "er"} og ${n(i.departures)} utsjekk${n(i.departures) === 1 ? "" : "er"}.`,
        n(i.unread) > 0 ? `${n(i.unread)} ${n(i.unread) === 1 ? "samtale" : "samtaler"} er ulest.` : "Ingen uleste samtaler.",
        n(i.tasks) > 0 ? `${n(i.tasks)} ${n(i.tasks) === 1 ? "oppgave" : "oppgaver"} har frist i dag.` : "",
        typeof i.occupancy === "number" ? `Belegget neste 30 dager er ${i.occupancy} %.` : "",
      ];
      return { text: parts.filter(Boolean).join(" ") };
    }
    case "chat":
      return { text: "AI er ikke koblet til i denne demoen, så Los kan ikke svare på spørsmål ennå. Når en API-nøkkel er lagt inn, svarer Los ut fra tallene dine." };
    case "translate":
    default:
      return null;
  }
}
