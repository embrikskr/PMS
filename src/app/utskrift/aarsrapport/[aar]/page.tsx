import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AnnualReportHelp, AnnualReportTables } from "@/components/accounting/AnnualReport";
import { PrintButton } from "@/components/accounting/PrintButton";
import { financeAccess } from "@/lib/accounting/access";
import { computeAnnualReport } from "@/lib/accounting/annual";
import { financeText } from "@/i18n/messages/app/finance";
import { getCookieLocale, getLocale } from "@/i18n/server";
import { dateLabel, localeForOrg } from "@/lib/accounting/format";
import { loadAccounting } from "@/lib/accounting/source";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: financeText[await getLocale()].print.annualTitle, robots: { index: false } };
}

/** Utskriftsvennlig årsoppsummering (hele organisasjonen eller én eier). */
export default async function PrintAnnualReport({ params, searchParams }: { params: Promise<{ aar: string }>; searchParams: Promise<{ eier?: string }> }) {
  const { aar } = await params;
  const sp = await searchParams;
  const year = Number(aar);
  if (!/^\d{4}$/.test(aar) || year < 2015 || year > 2100) notFound();
  const access = await financeAccess();
  if (access === "unauthenticated") redirect(`/logg-inn?neste=/utskrift/aarsrapport/${aar}`);
  if (access === "forbidden") notFound();

  const data = await loadAccounting();
  const owner = data.owners.find((o) => o.id === sp.eier) ?? null;
  if (sp.eier && sp.eier !== "own" && !owner) notFound();
  const report = computeAnnualReport(data, year, { ownerId: sp.eier ?? null });
  // Valgt språk (cookie) hvis det finnes, ellers organisasjonens språk.
  const locale = (await getCookieLocale()) ?? localeForOrg(data.settings.locale, data.settings.country);
  const t = financeText[locale].print;

  return (
    <main className="mx-auto max-w-5xl bg-sand-50 px-4 py-8 print:max-w-none print:bg-white print:p-0">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton locale={locale} />
      </div>
      <article className="rounded-2xl border border-sand-200 bg-white py-6 text-sm print:rounded-none print:border-0 print:py-0">
        <header className="flex flex-wrap items-start justify-between gap-4 px-5 pb-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">{t.annualKicker}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-fjord-900">{year}</h1>
            <p className="mt-1 text-muted">{owner ? owner.name : sp.eier === "own" ? t.ownProperties : t.allProperties}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">{data.settings.orgName}</p>
            {data.settings.orgNumber && <p className="text-xs text-muted">{t.orgNo(data.settings.orgNumber)}</p>}
            <p className="mt-1 text-xs text-muted">{t.printed(dateLabel(data.today, locale))}</p>
          </div>
        </header>
        {report.rows.length === 0 ? <p className="px-5 py-8 text-muted">{t.noProperties}</p> : <AnnualReportTables report={report} currency={data.settings.currency} locale={locale} />}
        <footer className="mt-6 border-t border-sand-200 px-5 pt-4">
          <AnnualReportHelp country={data.settings.country} locale={locale} />
        </footer>
      </article>
    </main>
  );
}
