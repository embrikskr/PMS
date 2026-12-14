import { lookup as dnsLookupCb } from "node:dns";
import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";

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
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (isIP(ip) !== 6) return true; // ikke en IP-adresse: stol ikke på den
  const v6 = ip.toLowerCase().replace(/%.*$/, "");
  // IPv4 pakket inn i IPv6 (::ffff:10.0.0.1, ::ffff:a00:1, ::10.0.0.1, NAT64 64:ff9b::a00:1).
  const mapped = /^(?:::ffff:|::|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapped) return isPrivateAddress(mapped[1]);
  const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v6);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return isPrivateAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    /^fe[89ab]/.test(v6) ||
    v6.startsWith("ff")
  );
}

const INTERNAL_HOST_RE = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/i;

type LookupAll = (host: string) => Promise<string[]>;

/**
 * Standard transport: https med et DNS-oppslag som avviser interne adresser i det
 * forbindelsen opprettes. Da kan ikke et vertsnavn peke ut på internett når vi
 * validerer og innover når vi kobler til (DNS rebinding).
 */
export function createGuardedFetch(
  opts: { resolve?: LookupAll; allowPrivate?: boolean; ca?: string | Buffer } = {},
): typeof fetch {
  const resolveAll: LookupAll =
    opts.resolve ??
    ((host) =>
      new Promise((res, rej) =>
        dnsLookupCb(host, { all: true }, (err, addrs) => (err ? rej(err) : res(addrs.map((a) => a.address)))),
      ));
  return ((input: URL | string, init: RequestInit = {}) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input));
      if (url.protocol !== "https:") return reject(new ICalFetchError("Lenken må bruke https"));
      const signal = init.signal ?? undefined;
      const req = httpsRequest(
        url,
        {
          method: "GET",
          headers: Object.fromEntries(new Headers(init.headers).entries()),
          ca: opts.ca,
          signal,
          // Ingen gjenbruk av forbindelser: hvert kall slår opp og sjekker adressen på nytt.
          agent: false,
          // Kalles av Node når vertsnavnet skal slås opp for selve tilkoblingen.
          lookup: (hostname, options, cb) => {
            resolveAll(hostname).then(
              (addrs) => {
                if (addrs.length === 0 || (!opts.allowPrivate && addrs.some(isPrivateAddress))) {
                  return cb(new ICalFetchError("Lenken peker til en intern adresse"), "", 4);
                }
                const list = addrs.map((address) => ({ address, family: isIP(address) === 6 ? 6 : 4 }));
                const wantsAll = typeof options === "object" && options !== null && (options as { all?: boolean }).all;
                if (wantsAll) (cb as unknown as (e: null, a: typeof list) => void)(null, list);
                else cb(null, list[0].address, list[0].family);
              },
              (err: NodeJS.ErrnoException) => cb(err, "", 4),
            );
          },
        },
        (res) => {
          const status = res.statusCode ?? 502;
          const headers = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (typeof v === "string") headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(", "));
          }
          const noBody = status === 204 || status === 304 || (status >= 300 && status < 400);
          if (noBody) res.resume();
          resolve(new Response(noBody ? null : (Readable.toWeb(res) as unknown as ReadableStream), { status, headers }));
        },
      );
      req.on("error", reject);
      req.end();
    })) as unknown as typeof fetch;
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
  if (url.protocol !== "https:") throw new ICalFetchError("Lenken må bruke https (begynne med https://)");
  if (url.username || url.password) throw new ICalFetchError("Lenken kan ikke ha brukernavn/passord");
  if (url.port && url.port !== "443") throw new ICalFetchError("Lenken kan ikke bruke en egen port");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // Interne navn og navn uten punktum (f.eks. "db", "metadata") skal aldri hentes.
  if (INTERNAL_HOST_RE.test(host) || (!isIP(host) && !host.includes("."))) {
    throw new ICalFetchError("Lenken peker til en intern adresse");
  }
  let addrs: string[];
  try {
    addrs = isIP(host) ? [host] : await resolve(host);
  } catch {
    throw new ICalFetchError("Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.");
  }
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
  const fetchImpl = deps.fetchImpl ?? createGuardedFetch({ resolve: deps.resolve });
  let url = await assertPublicUrl(rawUrl, deps.resolve);

  const headers: Record<string, string> = {
    accept: "text/calendar, text/plain;q=0.8, */*;q=0.5",
    "user-agent": "NorthyhostCalendarSync/1.0",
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
      throw new ICalFetchError(statusMessage(res.status), res.status);
    }
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_ICAL_BYTES) throw new ICalFetchError("Kalenderen er for stor");
    const body = await readLimited(res, MAX_ICAL_BYTES);
    return {
      notModified: false,
      body,
      etag: res.headers.get("etag"),
      lastModified: res.headers.get("last-modified"),
    };
  } catch (err) {
    if (err instanceof ICalFetchError) throw err;
    if ((err as Error).name === "AbortError" || (err as NodeJS.ErrnoException).code === "ABORT_ERR") {
      throw new ICalFetchError("Kanalen svarte ikke innen 15 sekunder");
    }
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
      throw new ICalFetchError("Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.");
    }
    throw new ICalFetchError(`Kunne ikke hente kalenderen: ${(err as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Feilmelding verten forstår. Tallet tas med så eksisterende logg og support kan bruke det. */
function statusMessage(status: number): string {
  if (status === 401 || status === 403) return `Kanalen avviste lenken (${status}). Lag en ny eksportlenke hos kanalen og lim den inn på nytt.`;
  if (status === 404 || status === 410) return `Kanalen finner ikke kalenderen (${status}). Lenken er trolig endret eller slettet hos kanalen.`;
  if (status === 429) return "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.";
  if (status >= 500) return `Kanalen har problemer akkurat nå (${status}). Vi prøver igjen ved neste synk.`;
  return `Kanalen svarte ${status}`;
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
