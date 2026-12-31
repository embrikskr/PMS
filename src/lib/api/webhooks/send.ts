/**
 * Sender én webhook til en adresse kunden har valgt. Adressen er ikke til å stole på: vi snakker bare https
 * med offentlige IP-adresser, følger aldri videresending, og sjekker IP-en i selve oppkoblingen, så en
 * adresse ikke kan bytte til et internt nett etter at den er godkjent.
 */
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
// IPv6: bare globale adresser (2000::/3) slippes gjennom, minus tunneler som kan peke på interne IPv4-adresser.
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPublicIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return !blocked.check(ip, "ipv4");
  if (v === 6) return globalV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
}

/** Null = grei adresse, ellers en feilkode dashbordet oversetter. */
export function checkWebhookUrl(raw: string): "invalid" | "https" | "private" | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "invalid";
  }
  if (u.protocol !== "https:") return "https";
  if (raw.length > 500 || u.username || u.password || u.hash) return "invalid";
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(host)) return isPublicIp(host) ? null : "private";
  if (host === "localhost" || !host.includes(".") || /\.(local|localhost|internal|lan|home|test)$/.test(host)) return "private";
  return null;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, found) => {
    if (err) return callback(err, "", 4);
    const list = found as LookupAddress[];
    // Peker noe av navnet mot et internt nett, avvises hele adressen.
    if (!list.length || list.some((a) => !isPublicIp(a.address))) return callback(Object.assign(new Error("address is not public"), { code: "EPRIVATE" }), "", 4);
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

export interface SendResult {
  ok: boolean;
  status: number | null;
  error: string | null;
}

export async function sendWebhook(url: string, body: string, headers: Record<string, string>, timeoutMs = 10_000): Promise<SendResult> {
  const bad = checkWebhookUrl(url);
  if (bad) return { ok: false, status: null, error: `address refused (${bad})` };
  return new Promise((resolve) => {
    const done = (r: SendResult) => {
      clearTimeout(timer);
      resolve(r);
    };
    const req = request(
      url,
      { method: "POST", lookup: publicLookup, agent: false, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body), "user-agent": "Northguest-Webhooks/1.0", ...headers } },
      (res) => {
        const status = res.statusCode ?? 0;
        // Svaret leses ikke: bare statuskoden betyr noe.
        res.destroy();
        const ok = status >= 200 && status < 300;
        done({ ok, status, error: ok ? null : `HTTP ${status}` });
      },
    );
    const timer = setTimeout(() => {
      req.destroy();
      done({ ok: false, status: null, error: "timeout" });
    }, timeoutMs);
    req.on("error", (err: NodeJS.ErrnoException) => done({ ok: false, status: null, error: err.code ?? "connection failed" }));
    req.end(body);
  });
}
