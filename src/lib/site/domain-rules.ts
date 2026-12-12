/**
 * Regler for eget domene: hvilke domener som kan kreves, og hvordan eierskap bevises.
 * Ren logikk uten nettverk eller database (testes i __tests__/domains.test.ts).
 *
 * Eierskapsbevis: verten legger inn en TXT-post på `_fjordly-verify.<domene>` med verdien
 * `fjordly-verify=<token>`. Tokenet er tilfeldig og hører til kravet (organisasjon + domene).
 * Først når vi finner tokenet i DNS blir domenet `verified`, og bare verifiserte domener rutes.
 */
import { CNAME_TARGET, SITES_DOMAIN, normalizeDomain } from "./config";

export const VERIFY_PREFIX = "_fjordly-verify";
export const VERIFY_VALUE_PREFIX = "fjordly-verify=";

/** IP-adressen et rot-domene (uten noe foran) skal peke på. Vercel sin er 76.76.21.21. */
export const A_RECORD = process.env.NEXT_PUBLIC_SITES_A_RECORD || process.env.SITES_A_RECORD || "76.76.21.21";

export type DomainRejection = "invalid" | "reserved";

/** Nøkkelen vi sammenligner domener på: små bokstaver, uten «www.» foran. */
export function domainKey(domain: string): string {
  return normalizeDomain(domain).replace(/^www\./, "");
}

export interface DomainEnv {
  sitesDomain: string;
  appHosts: string[];
  cnameTarget: string;
}

export function domainEnv(): DomainEnv {
  const appHosts = (process.env.APP_HOSTS || "").toLowerCase().split(",").map((h) => h.trim()).filter(Boolean);
  try {
    appHosts.push(new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").hostname.toLowerCase());
  } catch {
    // ugyldig adresse i miljøvariabelen: hopp over
  }
  return { sitesDomain: SITES_DOMAIN, appHosts, cnameTarget: CNAME_TARGET };
}

const BLOCKED_SUFFIXES = ["vercel.app", "vercel.dev", "vercel-dns.com", "localhost", "local", "internal", "test", "invalid", "example", "example.com", "example.org", "example.net", "supabase.co"];

const within = (key: string, root: string) => !!root && (key === root || key.endsWith(`.${root}`));

/**
 * Kan dette domenet knyttes til en vertsnettside? Avviser våre egne domener (appen, underdomenene,
 * CNAME-målet), plattformdomener og ting som ikke er ekte domener. null = greit.
 */
export function rejectDomain(input: string, env: DomainEnv = domainEnv()): DomainRejection | null {
  const domain = normalizeDomain(input);
  if (!domain) return "invalid";
  const key = domainKey(domain);
  if (!key.includes(".")) return "invalid";
  const own = [env.sitesDomain, env.cnameTarget, ...env.appHosts].map((h) => h.replace(/^www\./, ""));
  if (own.some((root) => within(key, root))) return "reserved";
  if (BLOCKED_SUFFIXES.some((root) => within(key, root))) return "reserved";
  return null;
}

/** DNS-postene verten skal legge inn. `host` er navnet slik de fleste leverandører vil ha det. */
export interface DnsRecord {
  purpose: "verify" | "point";
  type: "TXT" | "CNAME" | "A";
  /** Fullt navn, f.eks. _fjordly-verify.book.minhytte.no */
  name: string;
  value: string;
}

export function verificationName(domain: string) {
  return `${VERIFY_PREFIX}.${domain}`;
}
export function verificationValue(token: string) {
  return `${VERIFY_VALUE_PREFIX}${token}`;
}

/** Et rot-domene (minhytte.no) kan ikke ha CNAME og må bruke A-post. Enkel gjetning: to ledd. */
export function isApexDomain(domain: string) {
  const parts = domainKey(domain).split(".");
  return parts.length === 2 || (parts.length === 3 && /^(co|com|org|net)$/.test(parts[1]) && parts[2].length === 2);
}

export function dnsRecordsFor(domain: string, token: string, env: Pick<DomainEnv, "cnameTarget"> = domainEnv()): DnsRecord[] {
  return [
    { purpose: "verify", type: "TXT", name: verificationName(domain), value: verificationValue(token) },
    isApexDomain(domain) && !domain.startsWith("www.")
      ? { purpose: "point", type: "A", name: domain, value: A_RECORD }
      : { purpose: "point", type: "CNAME", name: domain, value: env.cnameTarget },
  ];
}

export interface DnsAnswers {
  /** TXT-poster på _fjordly-verify.<domene> (hver post kan være delt i flere biter). */
  txt: string[][];
  cname: string[];
  a: string[];
}

export interface DnsVerdict {
  /** Fant vi riktig token? Dette er eierskapsbeviset. */
  tokenFound: boolean;
  /** Peker domenet til oss, slik at siden faktisk vises der? */
  pointing: "ok" | "wrong" | "missing";
  /** Det vi fant (CNAME-mål eller IP-adresser), til feilmeldingen. */
  found: string[];
}

const clean = (v: string) => v.trim().toLowerCase().replace(/\.$/, "");

/** Vurderer DNS-svarene mot tokenet. Eierskap krever nøyaktig riktig TXT-verdi. */
export function evaluateDns(answers: DnsAnswers, token: string, env: Pick<DomainEnv, "cnameTarget"> = domainEnv()): DnsVerdict {
  const want = verificationValue(token);
  const tokenFound = !!token && answers.txt.some((chunks) => chunks.join("").trim().replace(/^"|"$/g, "") === want);
  let pointing: DnsVerdict["pointing"] = "missing";
  let found: string[] = [];
  if (answers.cname.length) {
    found = answers.cname.map(clean);
    pointing = found.some((c) => c === env.cnameTarget || c.endsWith(".vercel-dns.com")) ? "ok" : "wrong";
  }
  // Et CNAME til oss løses videre til A-poster vi ikke kjenner, så A sjekkes bare uten treff på CNAME.
  if (pointing !== "ok" && answers.a.length) {
    found = answers.a;
    pointing = answers.a.includes(A_RECORD) ? "ok" : "wrong";
  }
  return { tokenFound, pointing, found };
}
