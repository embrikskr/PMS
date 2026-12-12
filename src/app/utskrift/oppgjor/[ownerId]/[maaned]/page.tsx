import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/accounting/PrintButton";
import { StatementDocument } from "@/components/accounting/StatementDocument";
import { ownersText } from "@/i18n/messages/app/owners";
import { getCookieLocale, getLocale } from "@/i18n/server";
import { localeForOrg, type UiLocale } from "@/lib/accounting/format";
import { getPortalOwner, loadAccounting, loadPortalData, statementAccess } from "@/lib/accounting/source";
import { parseMonth } from "@/lib/accounting/period";
import { computeOwnerStatement } from "@/lib/accounting/statement";
import { getUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: ownersText[await getLocale()].doc.kicker, robots: { index: false } };
}

export default async function PrintStatement({ params }: { params: Promise<{ ownerId: string; maaned: string }> }) {
  const { ownerId, maaned } = await params;
  if (!/^\d{4}-\d{2}$/.test(maaned)) notFound();
  if (isSupabaseConfigured && !(await getUser())) redirect(`/logg-inn?neste=/utskrift/oppgjor/${ownerId}/${maaned}`);
  const access = await statementAccess(ownerId);
  if (!access) notFound();

  // Valgt språk (cookie) hvis det finnes, ellers organisasjonens språk.
  const chosen = await getCookieLocale();
  let locale: UiLocale;
  let doc: React.ReactNode;
  if (access === "manager") {
    const data = await loadAccounting();
    const owner = data.owners.find((o) => o.id === ownerId);
    if (!owner) notFound();
    const period = parseMonth(maaned, data.today);
    locale = chosen ?? localeForOrg(data.settings.locale, data.settings.country);
    const st = computeOwnerStatement({ owner, period, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: data.settings.vatRegistered, country: data.settings.country, status: data.statementStatus[`${owner.id}:${period.from}`] ?? "draft" });
    doc = <StatementDocument statement={st} owner={owner} orgName={data.settings.orgName} orgNumber={data.settings.orgNumber} currency={data.settings.currency} locale={locale} />;
  } else {
    const ctx = await getPortalOwner(ownerId);
    if (!ctx) notFound();
    const portal = await loadPortalData(ctx.owner);
    const st = portal.statements.find((s) => s.period.from.startsWith(maaned));
    if (!st) notFound();
    locale = chosen ?? localeForOrg(portal.locale, portal.country);
    doc = <StatementDocument statement={st} owner={ctx.owner} orgName={portal.orgName} orgNumber={portal.orgNumber} currency={portal.currency} locale={locale} />;
  }

  return (
    <main className="mx-auto max-w-4xl bg-sand-50 px-4 py-8 print:max-w-none print:bg-white print:p-0">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton locale={locale} />
      </div>
      {doc}
    </main>
  );
}
