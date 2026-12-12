import "server-only";
import { Resolver } from "node:dns/promises";
import { reportError } from "@/lib/observability";
import { evaluateDns, verificationName, type DnsAnswers, type DnsVerdict } from "./domain-rules";

const DNS_TIMEOUT_MS = 4000;

/** Oppslag som aldri henger: gir tom liste ved feil eller tidsavbrudd. */
async function lookup<T>(run: () => Promise<T[]>): Promise<T[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(),
      new Promise<T[]>((resolve) => {
        timer = setTimeout(() => resolve([]), DNS_TIMEOUT_MS + 500);
      }),
    ]);
  } catch {
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Henter TXT på _fjordly-verify.<domene> og CNAME/A på domenet. */
export async function resolveDomainDns(domain: string): Promise<DnsAnswers> {
  const r = new Resolver({ timeout: DNS_TIMEOUT_MS, tries: 1 });
  const [txt, cname, a] = await Promise.all([
    lookup(() => r.resolveTxt(verificationName(domain))),
    lookup(() => r.resolveCname(domain)),
    lookup(() => r.resolve4(domain)),
  ]);
  return { txt, cname, a };
}

/** Sjekker eierskap (TXT-token) og om domenet peker til oss. */
export async function checkDomainDns(domain: string, token: string): Promise<DnsVerdict> {
  return evaluateDns(await resolveDomainDns(domain), token);
}

/**
 * Legger domenet til i Vercel-prosjektet så det får SSL-sertifikat. Kalles bare for verifiserte domener.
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
    if (res.ok || res.status === 409) return "added";
    await reportError(new Error(`Vercel avviste domenet (${res.status})`), { area: "site" });
    return "failed";
  } catch (err) {
    await reportError(err, { area: "site" });
    return "failed";
  }
}

/** Fjerner domenet fra Vercel-prosjektet når verten kobler det fra. Feil her stopper ikke noe. */
export async function unregisterDomainWithHost(domain: string): Promise<void> {
  const token = process.env.VERCEL_API_TOKEN;
  const project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) return;
  const team = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
  try {
    await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(project)}/domains/${encodeURIComponent(domain)}${team}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
    });
  } catch (err) {
    await reportError(err, { area: "site" });
  }
}
