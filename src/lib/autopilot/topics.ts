/**
 * Hva AI får gjøre, valgt av kunden per tema. Ren logikk som også brukes i nettleseren.
 *
 * Gjestemeldinger: hvert tema står på av, forslag eller «sender selv». Temaene i HOST_ONLY
 * (klager, skader, refusjon, datoendring m.m.) kan aldri sendes uten et menneske, uansett hva
 * som er lagret eller sendt inn.
 *
 * Renhold: påminnelser, svar på spørsmål fra vaskeren og varsel ved forsinkelse.
 */
/** Temaer kunden kan la AI svare på selv. */
export const AUTO_TOPICS = ["wifi", "parking", "checkin", "checkout", "directions", "equipment", "rules", "area"] as const;
/** De fem som sendes selv på Halvautomatisk når kunden ikke har valgt noe annet. */
export const SIMPLE_TOPICS = ["wifi", "parking", "checkin", "checkout", "directions"] as const;
/** Alt annet. Kan stå på forslag eller av, aldri «sender selv». */
export const HOST_TOPIC = "other";
export const TOPICS = [...AUTO_TOPICS, HOST_TOPIC] as const;

export type AutoTopic = (typeof AUTO_TOPICS)[number];
export type Topic = (typeof TOPICS)[number];

export const LEVELS = ["off", "draft", "auto"] as const;
export type Level = (typeof LEVELS)[number];
export type TopicLevels = Partial<Record<AutoTopic, Level>> & { other?: "off" | "draft" };

export const isTopic = (v: unknown): v is Topic => typeof v === "string" && (TOPICS as readonly string[]).includes(v);
export const isSimpleTopic = (v: unknown): boolean => typeof v === "string" && (SIMPLE_TOPICS as readonly string[]).includes(v);

export interface CleaningLevels {
  /** Påminn vaskeren når oppdraget ikke er startet. */
  remind: Level;
  remindAfterMinutes: number;
  /** Svar på spørsmål fra vaskeren i vaskeappen. Av = rett til utleier. */
  questions: Level;
  /** Varsle utleier når vasken ikke er ferdig i tide. */
  delay: "off" | "auto";
  delayBeforeMinutes: number;
}

export interface GuestLevels {
  mode: Level;
  topics: TopicLevels;
}

/**
 * Nivået som gjelder for et tema. `mode` er hovedbryteren: av og forslag gjelder alt, så
 * «Forslag» i innboksen alltid stopper automatiske svar. Ukjent tema regnes som «other».
 */
export function topicLevel(s: GuestLevels, topic: string | null | undefined): Level {
  const t: Topic = isTopic(topic) ? topic : HOST_TOPIC;
  if (s.mode === "off") return "off";
  const own = s.topics[t];
  if (own === "off") return "off";
  if (s.mode === "draft" || t === HOST_TOPIC) return "draft";
  return own ?? (isSimpleTopic(t) ? "auto" : "draft");
}

export const allLevels = (s: GuestLevels): Record<Topic, Level> => Object.fromEntries(TOPICS.map((t) => [t, topicLevel(s, t)])) as Record<Topic, Level>;

/** Lager `mode` og `topics` av nivåene slik de vises på skjermen. */
export function fromLevels(levels: Record<Topic, Level>): GuestLevels {
  const topics = { ...levels, other: levels.other === "off" ? ("off" as const) : ("draft" as const) };
  const all: Level[] = Object.values(topics);
  return { mode: all.includes("auto") ? "auto" : all.includes("draft") ? "draft" : "off", topics };
}

export const PRESETS = ["off", "draft", "semi", "most"] as const;
export type Preset = (typeof PRESETS)[number];

export function presetLevels(p: Preset): Record<Topic, Level> {
  const of = (t: Topic): Level => {
    if (p === "off") return "off";
    if (p === "draft" || t === HOST_TOPIC) return "draft";
    return p === "most" || isSimpleTopic(t) ? "auto" : "draft";
  };
  return Object.fromEntries(TOPICS.map((t) => [t, of(t)])) as Record<Topic, Level>;
}

/** Hvilket ferdigvalg nivåene tilsvarer, eller null når kunden har satt sammen sitt eget. */
export function matchPreset(s: GuestLevels): Preset | null {
  const cur = allLevels(s);
  return PRESETS.find((p) => TOPICS.every((t) => presetLevels(p)[t] === cur[t])) ?? null;
}

/**
 * Ekstra sperre som ikke er avhengig av AI-ens egen vurdering: ord som tyder på klage, skade,
 * refusjon, avbestilling eller fare gjør at svaret alltid venter på et menneske.
 */
const SENSITIVE = [
  // nb, nn, da, sv
  /refusjon|refunder|refusion|återbetal|tilbakebetal|penge(r|ne)? tilbake|pengar(na)? tillbaka|kompensasjon|kompensation|erstatning|ersättning|prisavslag|rabatt?/i,
  /avbestill|avboka|avbok|afbestil|kanseller|annuller|endre dato|ändra datum|ændre dato|flytte (oppholdet|bookingen)/i,
  /klage|klagomål|misfornøyd|missnöjd|utilfreds|skuffe[dt]|besvik|ødelagt|ødela|trasig|i stykker|gått sönder|virker ikke|fungerer ikke|fungerar inte|skitten|smuts|beskidt|møkkete|mugg|mögel|skimmel/i,
  /brann|\bbrand\b|røyk(varsler|lukt| i )|gasslukt|lekkasje|läck|lækage|skadet seg|skadad|ambulanse|politi|\bpolis\b/i,
  // en
  /refund|money back|compensation|discount|cancel|change (the |my |our )?(date|booking)|complain|disappoint|unacceptable|broken|not working|doesn'?t work|dirty|mou?ld\b|\bfire\b|gas smell|smell(s)? (of )?gas|leak|injur|ambulance|police/i,
  // de, fi
  /erstattung|geld zurück|stornier|rabatt|beschwer|kaputt|defekt|funktioniert nicht|schmutzig|schimmel|feuer|notfall/i,
  /hyvity|palautu|peruut|peruu|valitus|valitta|rikki|ei toimi|likai|hometta|tulipalo|hätä/i,
];
export const isSensitive = (text: string): boolean => SENSITIVE.some((r) => r.test(text));
