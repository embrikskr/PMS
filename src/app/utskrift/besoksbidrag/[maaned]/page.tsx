import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LevyNotes, LevyReportTables } from "@/components/accounting/LevyReport";
import { PrintButton } from "@/components/accounting/PrintButton";
import { financeAccess } from "@/lib/accounting/access";
import { financeText } from "@/i18n/messages/app/finance";
import { getCookieLocale, getLocale } from "@/i18n/server";
import { dateLabel, localeForOrg, monthLabel, nok2 } from "@/lib/accounting/format";
import { LEVY_SOURCES } from "@/lib/accounting/levy-registry";
import { parseMonth } from "@/lib/accounting/period";
import { loadAccounting } from "@/lib/accounting/source";
import { computeLevyMonthReport, levyDueDate } from "@/lib/accounting/visitor-levy";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: financeText[await getLocale()].print.levyTitle, robots: { index: false } };
}

/** Utskriftsvennlig månedsrapport for besøksbidrag per kommune. */
export default async function PrintLevyReport({ params }: { params: Promise<{ maaned: string }> }) {
  const { maaned } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(maaned)) notFound();
  const access = await financeAccess();
  if (access === "unauthenticated") redirect(`/logg-inn?neste=/utskrift/besoksbidrag/${maaned}`);
  if (access === "forbidden") notFound();

  const data = await loadAccounting();
  const period = parseMonth(maaned, data.today);
  const report = computeLevyMonthReport(
    { properties: data.properties, bookings: data.bookings, owners: data.owners, orgVatRegistered: data.settings.vatRegistered },
    period,
    { customRules: data.compliance.customRules, channelCollects: data.compliance.channelCollects, pricesIncludeVat: data.settings.pricesIncludeVat },
  );
  const cur = data.settings.currency;
  const tot = report.totals;
  // Valgt språk (cookie) hvis det finnes, ellers organisasjonens språk.
  const locale = (await getCookieLocale()) ?? localeForOrg(data.settings.locale, data.settings.country);
  const fin = financeText[locale];
  const t = fin.print;

  return (
    <main className="mx-auto max-w-4xl bg-sand-50 px-4 py-8 print:max-w-none print:bg-white print:p-0">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton locale={locale} />
      </div>
      <article className="rounded-2xl border border-sand-200 bg-white py-6 text-sm print:rounded-none print:border-0 print:py-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-sand-200 px-5 pb-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">{t.levyKicker}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-fjord-900">{monthLabel(period.from, locale)}</h1>
            <p className="mt-1 text-muted">{t.levySub}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">{data.settings.orgName}</p>
            {data.settings.orgNumber && <p className="text-xs text-muted">{t.orgNo(data.settings.orgNumber)}</p>}
            <p className="mt-1 text-xs text-muted">{t.printed(dateLabel(data.today, locale))}</p>
          </div>
        </header>

        {report.rows.length === 0 ? (
          <p className="px-5 py-8 text-muted">{fin.levy.emptyText}</p>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-4 border-b border-sand-200 px-5 py-4">
              <div>
                <dt className="text-xs text-muted">{fin.report.calculated}</dt>
                <dd className="text-lg font-semibold tabular-nums">{nok2(tot.amount, cur, locale)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{fin.report.channelsResponsible.replace(/\s*:$/, "")}</dt>
                <dd className="text-lg font-semibold tabular-nums">{nok2(tot.channelResponsible, cur, locale)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{fin.report.youPay}</dt>
                <dd className="text-lg font-semibold tabular-nums">{nok2(tot.hostPays, cur, locale)}</dd>
              </div>
            </dl>
            <LevyReportTables report={report} currency={cur} details="expanded" locale={locale} />
          </>
        )}

        <footer className="mt-6 space-y-2 border-t border-sand-200 px-5 pt-4 text-xs text-muted">
          <LevyNotes report={report} locale={locale} />
          <p>
            {t.levyDeadline(dateLabel(levyDueDate(period, data.settings.vatRegistered), locale), data.settings.vatRegistered)}
          </p>
          <p>{t.sources} {LEVY_SOURCES.map((s) => s.url).join(" · ")}</p>
        </footer>
      </article>
    </main>
  );
}
