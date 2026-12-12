import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Printer } from "lucide-react";
import { StatementDocument } from "@/components/accounting/StatementDocument";
import { ownersText } from "@/i18n/messages/app/owners";
import { getCookieLocale, getLocale } from "@/i18n/server";
import { localeForOrg } from "@/lib/accounting/format";
import { getPortalOwner, loadPortalData } from "@/lib/accounting/source";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function generateMetadata(): Promise<Metadata> {
  return { title: ownersText[await getLocale()].portal.statementTitle };
}

export default async function OwnerStatementPage({ params, searchParams }: { params: Promise<{ maaned: string }>; searchParams: Promise<{ eier?: string }> }) {
  const { maaned } = await params;
  const sp = await searchParams;
  if (!/^\d{4}-\d{2}$/.test(maaned)) notFound();
  if (isSupabaseConfigured && !(await getUser())) redirect(`/logg-inn?neste=/eier/oppgjor/${maaned}`);
  const ctx = await getPortalOwner(sp.eier ?? null);
  if (!ctx) notFound();
  const data = await loadPortalData(ctx.owner);
  const st = data.statements.find((s) => s.period.from.startsWith(maaned));
  if (!st) notFound();
  const locale = (await getCookieLocale()) ?? localeForOrg(data.locale, data.country);
  const t = ownersText[locale].portal;
  const q = ctx.mode === "demo" ? `?eier=${ctx.owner.id}` : "";
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/eier${q}`} className="text-sm text-muted hover:text-ink">
          {t.back}
        </Link>
        <a href={`/utskrift/oppgjor/${ctx.owner.id}/${maaned}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sand-200 bg-white px-3.5 text-sm font-medium hover:bg-sand-50">
          <Printer className="h-4 w-4" />
          {t.downloadPdf}
        </a>
      </div>
      <StatementDocument statement={st} owner={ctx.owner} orgName={data.orgName} orgNumber={data.orgNumber} currency={data.currency} locale={locale} />
    </div>
  );
}
