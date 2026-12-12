"use client";
/**
 * Klient for Fjordly AI. Kaller POST /api/ai ({ task, input } → { text, data? }).
 * Endepunktet eies av AI-backenden. Hvis det mangler eller feiler, bruker vi
 * lokale maltekster slik at UI-et alltid kan demonstreres.
 */
import { useCallback, useState } from "react";

export type AiTask = "reply" | "summary" | "pricing" | "listing" | "website" | "review" | "brief" | "chat" | "translate";

export interface AiResult {
  text: string;
  data?: Record<string, unknown>;
  source: "ai" | "demo";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Input = Record<string, any>;

export async function askAi(task: AiTask, input: Input): Promise<AiResult> {
  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ task, input }),
    });
    if (res.ok) {
      const json = await res.json();
      if (typeof json?.text === "string" && json.text.trim()) return { text: json.text, data: json.data, source: "ai" };
    }
  } catch {
    /* faller tilbake til demo */
  }
  await new Promise((r) => setTimeout(r, 650 + Math.random() * 500));
  return { ...demo(task, input), source: "demo" };
}

export function useAi(task: AiTask) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiResult | null>(null);
  const run = useCallback(
    async (input: Input) => {
      setLoading(true);
      try {
        const r = await askAi(task, input);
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
  const t = ` ${text.toLowerCase()} `;
  if (/ (hej|vår|lilla|väldigt|får vi) /.test(t)) return "sv";
  if (/ (hallo|wie|und|habt|nordlichter|ihr) /.test(t)) return "de";
  if (/ (bonjour|pouvons|nous|notre|après) /.test(t)) return "fr";
  if (/[æøå]| (hei|takk|vi|er|det) /.test(t)) return "nb";
  if (/ (hi|the|is|we|our|can|what) /.test(t)) return "en";
  return fallback;
}

function demo(task: AiTask, i: Input): Omit<AiResult, "source"> {
  switch (task) {
    case "reply": {
      const msg: string = (i.message ?? "").toLowerCase();
      const lang: string = detectLanguage(i.message ?? "", i.guestLanguage ?? "nb");
      const name = first(i.guestName);
      const facts = i.propertyFacts ?? {};
      if (lang === "en" || lang === "fr" || lang === "nl") {
        if (msg.includes("cancel") || msg.includes("sick"))
          return { text: `Hi ${name}, I'm so sorry to hear that – I hope she feels better soon. We can happily move your stay to new dates free of charge within the next 12 months. Just tell me which dates suit you and I'll hold them right away. If you'd prefer to cancel, I'll check what we can refund under your booking's policy and get back to you today.` };
        if (msg.includes("parking") || msg.includes("tesla") || msg.includes("charge"))
          return { text: `Hi ${name}! Yes, there's free parking for two cars right by the entrance, and an EV charger (Type 2, 11 kW) you're welcome to use. Charging is included in your stay. Let me know if you need anything else before you arrive!` };
        if (msg.includes("bagage") || msg.includes("luggage") || msg.includes("bagages"))
          return { text: `Bonjour ${name} ! Bien sûr, vous pouvez laisser vos bagages dans l'entrée jusqu'à 16h30. Fermez simplement la porte derrière vous – la serrure se verrouille automatiquement. Bon voyage !` };
        return { text: `Hi ${name}! Thanks for your message. Check-in is from ${facts.checkInTime ?? "15:00"} and you'll receive your door code by SMS the day before arrival. Let me know if there's anything else I can help with!` };
      }
      if (lang === "de")
        return { text: `Hallo ${name}! Im Dezember und Januar stehen die Chancen auf Nordlichter sehr gut – bei klarem Himmel oft schon ab 18 Uhr. Wir schicken euch jeden Nachmittag eine Nordlicht-Prognose per SMS. Für Touren empfehlen wir eine Nordlicht-Safari mit Kleinbus, die euch dorthin bringt, wo es nicht bewölkt ist. Soll ich euch ein paar Anbieter schicken?` };
      if (lang === "sv")
        return { text: `Hej ${name}! Absolut, lugna hundar är välkomna 🐶 Vi tar en städavgift på 400 kr för husdjur, och det finns en hundbädd och vattenskål på plats. Hör av dig om du undrar något mer!` };
      if (msg.includes("innsjekk") || msg.includes("tidlig"))
        return { text: `Hei ${name}! Det skal vi få til. Vasken er ferdig rundt kl 12 den dagen, så du kan sjekke inn fra 12:30 uten ekstra kostnad. Jeg sender dørkoden på SMS når hytta er klar. God tur!` };
      if (msg.includes("internett") || msg.includes("wi-fi") || msg.includes("wifi"))
        return { text: `Hei ${name}, så leit! Vi har startet ruteren på nytt fra vår side nå. Prøv å koble til «Fjordly-Gjest» igjen om to minutter. Hvis det fortsatt ikke virker, kommer Ole innom innen en time med en mobil ruter, så dere kan jobbe.` };
      if (msg.includes("ved") || msg.includes("badstu"))
        return { text: `Hei ${name}! Ja, ved til både peis og badstue er inkludert. Du finner den i vedskjulet til venstre for inngangen. Badstua tar ca. 45 minutter å varme opp. Kos dere!` };
      if (msg.includes("barneseng") || msg.includes("barnestol"))
        return { text: `Hei ${name}! Ja, vi har både barneseng og barnestol. Jeg sørger for at de står klare når dere kommer. Sengetøy til barnesenga er inkludert.` };
      if (msg.includes("takk"))
        return { text: `Tusen takk, ${name}! Så hyggelig å høre at dere koste dere. Dere er hjertelig velkomne tilbake – som takk får dere 10 % rabatt med koden VELKOMMEN10 når dere booker direkte hos oss.` };
      return { text: `Hei ${name}! Takk for meldingen. Jeg ser på det og kommer tilbake til deg i løpet av kort tid.` };
    }
    case "summary": {
      const b = i.booking ?? {};
      return {
        text: `${first(i.guest?.name)} (${i.guest?.country ?? "ukjent land"}) kommer ${b.nights ?? "?"} netter via ${b.channelName ?? "kanal"}. ${i.guest?.stays > 1 ? `Har bodd hos dere ${i.guest.stays} ganger før – stamgjest. ` : "Første opphold. "}${b.notes ? `Merk: ${b.notes.toLowerCase()}. ` : ""}Betaling er ${b.paid >= b.total ? "fullført" : "delvis mottatt – send betalingslenke"}. Ingen åpne problemer i samtalen.`,
      };
    }
    case "pricing": {
      const rate = Number(i.currentRate ?? 2000);
      const occ = Number(i.occupancyNext30 ?? 60);
      const up = occ > 75;
      const suggested = Math.round((rate * (up ? 1.12 : 0.9)) / 50) * 50;
      return {
        text: up
          ? `Høy etterspørsel: ${occ} % belegg neste 30 dager og sammenlignbare utleiere i ${i.city ?? "området"} ligger ${Math.round((Number(i.compsAvg ?? rate) / rate - 1) * 100)} % høyere. Hev prisen til ${suggested} kr.`
          : `Ledige netter nærmer seg uten bookinger. Senk til ${suggested} kr og tillat 2-netters opphold for å fylle hullet.`,
        data: { rate: suggested },
      };
    }
    case "listing": {
      const p = i.property ?? {};
      return {
        text: `${p.name} – ${(p.amenities ?? []).slice(0, 3).join(", ").toLowerCase()}\n\n${p.description} Her våkner du til stillhet og natur, men har likevel alt du trenger: ${(p.amenities ?? []).join(", ").toLowerCase()}. Plass til ${p.maxGuests} gjester fordelt på ${p.bedrooms} soverom.\n\nSelvinnsjekk med ${String(p.lockType ?? "kodelås").toLowerCase()}, og du får personlige tips om området fra oss før ankomst.`,
      };
    }
    case "website": {
      const units: { city?: string; type?: string }[] = i.units ?? [];
      const cities = [...new Set(units.map((u) => u.city).filter(Boolean))] as string[];
      const where = cities.length > 3 ? "Norden" : cities.length > 2 ? `${cities.slice(0, -1).join(", ")} og ${cities.at(-1)}` : cities.join(" og ") || "Norden";
      const list = cities.length > 3 ? `${cities.slice(0, 3).join(", ")} og flere steder` : where;
      const name = i.business?.name ?? "oss";
      const data = {
        heroTitle: cities.length === 1 ? `Bo godt i ${cities[0]}` : `Steder å bo i ${where}`,
        heroSubtitle: `${units.length} steder i ${list}. Book direkte hos ${name}, så får du beste pris og svar fra en ekte vert.`,
        highlights: ["Beste pris når du booker her", "Betal trygt med Vipps eller kort", "Personlig svar fra verten"],
        aboutText: `Vi i ${name} leier ut ${units.length} steder i ${list}. Vi kjenner hvert sted godt, og vi passer på at alt er rent og klart når du kommer.\n\nBooker du direkte hos oss, betaler du ingen gebyrer til mellomledd. Har du spørsmål før eller under oppholdet, svarer vi selv.`,
        seoDescription: `Book overnatting i ${where} direkte hos ${name}. Beste pris, trygg betaling og personlig service.`.slice(0, 155),
      };
      return { text: i.field === "aboutText" ? data.aboutText : data.heroSubtitle, data };
    }
    case "review": {
      const r = Number(i.rating ?? 5);
      const name = first(i.guestName);
      const en = i.language === "en";
      if (r >= 5) return { text: en ? `Thank you so much, ${name}! We're thrilled you enjoyed your stay and hope to welcome you back soon.` : `Tusen takk, ${name}! Så glad vi er for at dere hadde et fint opphold – velkommen tilbake!` };
      return {
        text: en
          ? `Thank you for the honest feedback, ${name}. You're right, and we're sorry about that. We've already upgraded the router and added a backup 4G modem so it won't happen again. We hope to welcome you back!`
          : `Takk for ærlig tilbakemelding, ${name}. Det tar vi på alvor, og vi har allerede gjort tiltak slik at det ikke skjer igjen. Håper vi ses igjen!`,
      };
    }
    case "brief":
      return {
        text: `God morgen! I dag har du ${i.arrivals ?? 0} innsjekker og ${i.departures ?? 0} utsjekker. ${i.unread ?? 0} gjester venter på svar – to av dem haster (tidlig innsjekk og Wi-Fi). Belegget neste 30 dager er ${i.occupancy ?? 0} %, og jeg har funnet ${i.gaps ?? 3} ledige hull der en lavere pris kan gi booking. Det er meldt snø i Trysil i natt, så brøyting er lagt inn som oppgave til Ole.`,
      };
    case "translate":
      return { text: i.text ?? "" };
    case "chat":
    default: {
      const q: string = (i.question ?? "").toLowerCase();
      if (q.includes("inntekt") || q.includes("omsetning"))
        return { text: "Inntektene denne måneden er 12 % høyere enn samme måned i fjor. Trysil Ski-in Lodge står for nesten en tredjedel, drevet av høy juletrafikk. Bryggeloftet har lavest belegg (61 %) – jeg anbefaler å senke prisen på hverdager med 10 %." };
      if (q.includes("ledig") || q.includes("hull"))
        return { text: "Jeg fant 6 ledige hull på 1–2 netter de neste tre ukene, mest i Bergen og Oslo. Hvis du åpner for 1-netters opphold og senker prisen med 15 % på disse datoene, anslår jeg ca. 9 800 kr i ekstra inntekt." };
      if (q.includes("vask") || q.includes("renhold"))
        return { text: "Det er 7 utvasker de neste tre dagene. Kari har tre på fredag med tett innsjekk etter – jeg foreslår å flytte Hafjell til Rent & Pent AS for å unngå forsinkelse." };
      return { text: "Jeg kan svare på spørsmål om bookinger, inntekter, belegg, gjester og oppgaver, og jeg kan lage svarutkast, justere priser og opprette oppgaver for deg. Hva vil du vite?" };
    }
  }
}
