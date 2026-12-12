"use server";
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { normalizeSiteConfig, readWebsiteSettings, type SiteConfig, type WebsiteSettings } from "@/lib/site/config";
import { checkDomainDns, registerDomainWithHost, type DomainCheck } from "@/lib/site/domains";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function current() {
  const repo = await getRepo();
  const snap = await repo.snapshot();
  const hero = snap.properties[0]?.images[0] ?? "";
  return { repo, org: snap.org, ws: readWebsiteSettings(snap.org.settings, snap.org, hero) };
}

async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    console.error("[nettside]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Noe gikk galt" };
  }
}

/** Lagrer utkastet. Gjestene ser det ikke før det publiseres. */
export async function saveSiteDraft(input: SiteConfig): Promise<Result<WebsiteSettings>> {
  return guard(async () => {
    const { repo, ws } = await current();
    const next: WebsiteSettings = { ...ws, draft: normalizeSiteConfig(input, ws.draft) };
    await repo.updateOrgSettings({ website: next });
    return next;
  });
}

/** Publiserer utkastet slik at gjestene ser det. */
export async function publishSite(input: SiteConfig): Promise<Result<WebsiteSettings & { domain: "added" | "skipped" | "failed" | null }>> {
  return guard(async () => {
    const { repo, ws } = await current();
    const draft = normalizeSiteConfig(input, ws.draft);
    const next: WebsiteSettings = { draft, published: draft, publishedAt: new Date().toISOString() };
    await repo.updateOrgSettings({ website: next });
    const domain = draft.customDomain && draft.customDomain !== ws.published?.customDomain ? await registerDomainWithHost(draft.customDomain) : null;
    revalidatePath("/s", "layout");
    return { ...next, domain };
  });
}

/** Sjekker om det egne domenet peker riktig i DNS. */
export async function checkSiteDomain(domain: string): Promise<Result<DomainCheck>> {
  return guard(async () => {
    await getRepo();
    if (!/^[a-z0-9.-]{4,253}$/.test(domain)) throw new Error("Ugyldig domene");
    return checkDomainDns(domain);
  });
}
