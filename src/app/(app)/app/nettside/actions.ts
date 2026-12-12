"use server";
import { revalidatePath } from "next/cache";
import { getRepo, isDemoMode } from "@/lib/data";
import { reportError } from "@/lib/observability";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { normalizeSiteConfig, publishSettings, readWebsiteSettings, unpublishSettings, type SiteConfig, type WebsiteSettings } from "@/lib/site/config";
import { dnsRecordsFor, type DnsRecord, type DnsVerdict } from "@/lib/site/domain-rules";
import { claimDomain, getDomainStore, verifyDomain, type ClaimError, type DomainClaim } from "@/lib/site/domain-store";
import { checkDomainDns, registerDomainWithHost, unregisterDomainWithHost } from "@/lib/site/domains";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Feil som trygt kan vises til brukeren. */
class UserError extends Error {}

async function current() {
  const repo = await getRepo();
  const snap = await repo.snapshot();
  const hero = snap.properties[0]?.images[0] ?? "";
  return { repo, org: snap.org, ws: readWebsiteSettings(snap.org.settings, snap.org, hero, { demoPublished: isDemoMode }) };
}

/** Publisering og domene er forbeholdt eier og administrator. I demomodus er du eier. */
async function requireAdmin(message = "Bare eier eller administrator kan publisere nettsiden og endre domene.") {
  if (!isSupabaseConfigured) return;
  const { getCurrentOrg } = await import("@/lib/auth");
  const me = await getCurrentOrg();
  if (!me) throw new UserError("Du er ikke logget inn.");
  if (me.role !== "owner" && me.role !== "admin") throw new UserError(message);
}

async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    if (err instanceof UserError) return { ok: false, error: err.message };
    await reportError(err, { area: "site" });
    return { ok: false, error: "Noe gikk galt. Prøv igjen." };
  }
}

/** Lagrer utkastet. Gjestene ser det ikke før det publiseres. */
export async function saveSiteDraft(input: SiteConfig): Promise<Result<WebsiteSettings>> {
  return guard(async () => {
    // Utkastet lagres på organisasjonen, som bare eier og administrator kan endre (samme som publisering).
    await requireAdmin("Bare eier eller administrator kan endre nettsiden.");
    const { repo, ws } = await current();
    const next: WebsiteSettings = { ...ws, draft: normalizeSiteConfig(input, ws.draft) };
    await repo.updateOrgSettings({ website: next });
    return next;
  });
}

/** Publiserer utkastet (kopierer det til publisert versjon) slik at gjestene ser det. */
export async function publishSite(input: SiteConfig): Promise<Result<WebsiteSettings>> {
  return guard(async () => {
    await requireAdmin();
    const { repo, ws } = await current();
    const next = publishSettings(ws, normalizeSiteConfig(input, ws.draft));
    await repo.updateOrgSettings({ website: next });
    revalidatePath("/s", "layout");
    return next;
  });
}

/** Tar nettsiden ned. Utkastet beholdes, og siden gir 404 til den publiseres igjen. */
export async function unpublishSite(): Promise<Result<WebsiteSettings>> {
  return guard(async () => {
    await requireAdmin();
    const { repo, ws } = await current();
    const next = unpublishSettings(ws);
    await repo.updateOrgSettings({ website: next });
    revalidatePath("/s", "layout");
    return next;
  });
}

// ---------- Eget domene ----------

export interface DomainState {
  domain: string;
  status: "pending" | "verified";
  /** DNS-postene verten skal legge inn hos domeneleverandøren. */
  records: DnsRecord[];
  pointsHere: boolean;
  lastCheckedAt: string | null;
  /** Resultatet av siste «Sjekk nå» i denne økten. */
  verdict?: DnsVerdict;
  /** true når DNS-sjekken ikke er ekte (demomodus). */
  simulated: boolean;
  /** Ruter appen egne domener (SITES_CUSTOM_DOMAINS=1)? Ellers vises siden ikke på domenet ennå. */
  routingEnabled: boolean;
}

const CLAIM_ERRORS: Record<ClaimError, string> = {
  invalid: "Dette ser ikke ut som et gyldig domene. Skriv f.eks. book.dittnavn.no.",
  reserved: "Dette domenet kan ikke brukes. Bruk et domene du selv eier.",
  taken: "Domenet er allerede koblet til en annen konto. Eier du domenet, kan du ta kontakt med oss.",
};

function toState(claim: DomainClaim, verdict?: DnsVerdict): DomainState {
  return {
    domain: claim.domain,
    status: claim.status,
    records: dnsRecordsFor(claim.domain, claim.token),
    pointsHere: claim.pointsHere,
    lastCheckedAt: claim.lastCheckedAt,
    verdict,
    simulated: isDemoMode,
    routingEnabled: process.env.SITES_CUSTOM_DOMAINS === "1",
  };
}

/** Domenet organisasjonen har lagt inn (eller null). */
export async function getSiteDomain(): Promise<Result<DomainState | null>> {
  return guard(async () => {
    const { org } = await current();
    const claim = await (await getDomainStore()).getForOrg(org.id);
    return claim ? toState(claim) : null;
  });
}

/** Legger inn et domene. Det brukes ikke før eierskapet er bevist med TXT-posten. */
export async function setSiteDomain(input: string): Promise<Result<DomainState>> {
  return guard(async () => {
    await requireAdmin();
    const { org } = await current();
    const store = await getDomainStore();
    const before = await store.getForOrg(org.id);
    const r = await claimDomain(store, org.id, input);
    if (!r.ok) throw new UserError(CLAIM_ERRORS[r.error]);
    if (before?.status === "verified" && before.key !== r.claim.key) {
      await unregisterDomainWithHost(before.domain);
      revalidatePath("/s", "layout");
    }
    return toState(r.claim);
  });
}

/** «Sjekk nå»: slår opp DNS. Finner vi tokenet, blir domenet verifisert. */
export async function checkSiteDomain(): Promise<Result<DomainState>> {
  return guard(async () => {
    await requireAdmin();
    const { org } = await current();
    const store = await getDomainStore();
    // Demomodus har ikke noe ekte domene å slå opp: sjekken simuleres og merkes tydelig i UI.
    const check = isDemoMode ? async (): Promise<DnsVerdict> => ({ tokenFound: true, pointing: "ok", found: [] }) : checkDomainDns;
    const r = await verifyDomain(store, org.id, check);
    if (!r.ok) throw new UserError(r.error === "taken" ? CLAIM_ERRORS.taken : "Legg inn et domene først.");
    if (r.claim.status === "verified" && (r.newlyVerified || r.verdict.pointing !== "ok")) {
      const hosted = await registerDomainWithHost(r.claim.domain);
      if (hosted === "failed") await reportError(new Error("Kunne ikke legge domenet til hos Vercel"), { area: "site" });
    }
    if (r.newlyVerified) revalidatePath("/s", "layout");
    return toState(r.claim, r.verdict);
  });
}

/** Kobler fra domenet. Nettsiden ligger fortsatt på underdomenet. */
export async function removeSiteDomain(): Promise<Result<null>> {
  return guard(async () => {
    await requireAdmin();
    const { org } = await current();
    const store = await getDomainStore();
    const claim = await store.getForOrg(org.id);
    if (claim) {
      await store.remove(org.id);
      if (claim.status === "verified") await unregisterDomainWithHost(claim.domain);
      revalidatePath("/s", "layout");
    }
    return null;
  });
}
