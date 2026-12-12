import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Henter en iCal-lenke trygt. Lenkene limes inn av brukere, så vi må
 * hindre at noen bruker oss til å nå interne adresser (SSRF), og vi må
 * tåle trege eller enorme svar.
 */

export const MAX_ICAL_BYTES = 5 * 1024 * 1024;
export const FETCH_TIMEOUT_MS = 15_000;

export class ICalFetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ICalFetchError";
  }
}

export interface FetchICalResult {
  notModified: boolean;
  body: string;
  etag: string | null;
  lastModified: string | null;
}

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPrivateAddress(v6.slice(7));
  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    v6.startsWith("fe80") ||
    v6.startsWith("ff")
  );
}

/** Validerer at URL-en er https (eller webcal) og peker ut på internett. */
export async function assertPublicUrl(
  rawUrl: string,
  resolve: (host: string) => Promise<string[]> = async (h) =>
    (await lookup(h, { all: true })).map((r) => r.address),
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim().replace(/^webcals?:\/\//i, "https://"));
  } catch {
    throw new ICalFetchError("Ugyldig lenke");
  }
  if (url.protocol !== "https:") throw new ICalFetchError("Lenken må bruke https");
  if (url.username || url.password) throw new ICalFetchError("Lenken kan ikke ha brukernavn/passord");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new ICalFetchError("Lenken peker til en intern adresse");
  }
  const addrs = isIP(host) ? [host] : await resolve(host);
  if (addrs.length === 0 || addrs.some(isPrivateAddress)) {
    throw new ICalFetchError("Lenken peker til en intern adresse");
  }
  return url;
}

export async function fetchICal(
  rawUrl: string,
  cache: { etag?: string | null; lastModified?: string | null } = {},
  deps: {
    fetchImpl?: typeof fetch;
    resolve?: (host: string) => Promise<string[]>;
  } = {},
): Promise<FetchICalResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  let url = await assertPublicUrl(rawUrl, deps.resolve);

  const headers: Record<string, string> = {
    accept: "text/calendar, text/plain;q=0.8, */*;q=0.5",
    "user-agent": "FjordlyCalendarSync/1.0",
  };
  if (cache.etag) headers["if-none-match"] = cache.etag;
  if (cache.lastModified) headers["if-modified-since"] = cache.lastModified;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    // Følg omdirigeringer manuelt så hvert hopp sjekkes mot interne adresser.
    let res: Response | null = null;
    for (let hop = 0; hop < 5; hop++) {
      res = await fetchImpl(url, { headers, redirect: "manual", signal: controller.signal });
      if (res.status >= 300 && res.status < 400 && res.status !== 304) {
        const loc = res.headers.get("location");
        if (!loc) throw new ICalFetchError("Omdirigering uten mål", res.status);
        url = await assertPublicUrl(new URL(loc, url).toString(), deps.resolve);
        continue;
      }
      break;
    }
    if (!res) throw new ICalFetchError("Ingen respons");
    if (res.status >= 300 && res.status < 400 && res.status !== 304) {
      throw new ICalFetchError("For mange omdirigeringer", res.status);
    }
    if (res.status === 304) {
      return {
        notModified: true,
        body: "",
        etag: res.headers.get("etag") ?? cache.etag ?? null,
        lastModified: res.headers.get("last-modified") ?? cache.lastModified ?? null,
      };
    }
    if (!res.ok) {
      throw new ICalFetchError(`Kanalen svarte ${res.status}`, res.status);
    }
    const body = await readLimited(res, MAX_ICAL_BYTES);
    return {
      notModified: false,
      body,
      etag: res.headers.get("etag"),
      lastModified: res.headers.get("last-modified"),
    };
  } catch (err) {
    if (err instanceof ICalFetchError) throw err;
    if ((err as Error).name === "AbortError") throw new ICalFetchError("Tidsavbrudd ved henting");
    throw new ICalFetchError(`Kunne ikke hente kalenderen: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

async function readLimited(res: Response, max: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      throw new ICalFetchError("Kalenderen er for stor");
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder("utf-8").decode(buf);
}
