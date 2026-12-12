import "server-only";
import { promises as dns } from "node:dns";
import { CNAME_TARGET } from "./config";

export type DomainStatus = "ok" | "wrong" | "missing";

export interface DomainCheck {
  status: DomainStatus;
  /** Det vi fant i DNS (CNAME-mål eller IP-adresser). */
  found: string[];
}

/** IP-adressen et rot-domene (uten www/book foran) skal peke på. Vercel sin er 76.76.21.21. */
export const A_RECORD = process.env.SITES_A_RECORD || "76.76.21.21";

/** Sjekker om domenet peker til oss: CNAME til CNAME_TARGET, eller A-post til A_RECORD. */
export async function checkDomainDns(domain: string): Promise<DomainCheck> {
  const cname = await dns.resolveCname(domain).catch(() => [] as string[]);
  if (cname.length) {
    const ok = cname.some((c) => c.toLowerCase().replace(/\.$/, "") === CNAME_TARGET || c.toLowerCase().endsWith(".vercel-dns.com"));
    return { status: ok ? "ok" : "wrong", found: cname };
  }
  const a = await dns.resolve4(domain).catch(() => [] as string[]);
  if (a.length) return { status: a.includes(A_RECORD) ? "ok" : "wrong", found: a };
  return { status: "missing", found: [] };
}

/**
 * Legger domenet til i Vercel-prosjektet så det får SSL-sertifikat.
 * Gjør ingenting før VERCEL_API_TOKEN og VERCEL_PROJECT_ID er satt.
 */
export async function registerDomainWithHost(domain: string): Promise<"added" | "skipped" | "failed"> {
  const token = process.env.VERCEL_API_TOKEN;
  const project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) return "skipped";
  const team = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
  try {
    const res = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(project)}/domains${team}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ name: domain }),
    });
    // 409 = finnes allerede i prosjektet
    return res.ok || res.status === 409 ? "added" : "failed";
  } catch {
    return "failed";
  }
}
