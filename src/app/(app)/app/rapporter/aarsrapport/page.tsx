import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { AnnualReportHelp, AnnualReportTables } from "@/components/accounting/AnnualReport";
import { Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { computeAnnualReport } from "@/lib/accounting/annual";
import { loadAccounting } from "@/lib/accounting/source";
import { getLocale } from "@/i18n/server";
import { reportsText } from "@/i18n/messages/app/reports";

export async function generateMetadata(): Promise<Metadata> {
  return { title: reportsText[await getLocale()].annual.meta };
}

/** Årsoppsummering per eiendom og eier, som underlag til skattemeldingen. */
export default async function AnnualReportPage({ searchParams }: { searchParams: Promise<{ aar?: string; eier?: string }> }) {
  const sp = await searchParams;
  const data = await loadAccounting();
  const locale = await getLocale();
  const t = reportsText[locale].annual;
  const thisYear = Number(data.today.slice(0, 4));
  const firstYear = Math.min(thisYear - 1, ...data.bookings.map((b) => Number(b.checkIn.slice(0, 4))).filter((y) => y > 2000));
  const years = Array.from({ length: thisYear - Math.max(firstYear, thisYear - 6) + 1 }, (_, i) => thisYear - i);
  // Før mars er det som regel fjoråret man trenger til skattemeldingen.
  const fallback = Number(data.today.slice(5, 7)) <= 4 ? thisYear - 1 : thisYear;
  const year = years.includes(Number(sp.aar)) ? Number(sp.aar) : fallback;
  const ownerId = sp.eier === "own" || data.owners.some((o) => o.id === sp.eier) ? sp.eier! : null;
  const report = computeAnnualReport(data, year, { ownerId });
  const qs = new URLSearchParams({ aar: String(year), ...(ownerId ? { eier: ownerId } : {}) }).toString();
  const empty = report.totals.bookings === 0 && report.totals.cleaningCosts + report.totals.otherCosts === 0;
  const selectClass = "h-9 cursor-pointer rounded-xl border border-sand-200 bg-white px-3 text-sm";

  return (
    <div>
      <PageHeader
        title={t.title(year)}
        translated
        actions={
          <>
            <a href={`/utskrift/aarsrapport/${year}${ownerId ? `?eier=${ownerId}` : ""}`} target="_blank" rel="noreferrer">
              <Button>
                <Printer className="h-4 w-4" />
                {t.print}
              </Button>
            </a>
            <a href={`/api/okonomi/aarsrapport?${qs}`} download>
              <Button variant="primary">
                <Download className="h-4 w-4" />
                {t.download}
              </Button>
            </a>
          </>
        }
      />
      <Link href="/app/rapporter" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.allReports}
      </Link>

      <Card className="pb-4">
        <CardHeader title={t.cardTitle} subtitle={t.cardSub} />
        <form method="get" className="flex flex-wrap items-end gap-3 px-5 pb-4">
          <label className="text-xs text-muted">
            {t.year}
            <select name="aar" defaultValue={year} className={`mt-1 block ${selectClass}`}>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
          {data.owners.length > 0 && (
            <label className="text-xs text-muted">
              {t.owner}
              <select name="eier" defaultValue={ownerId ?? ""} className={`mt-1 block ${selectClass}`}>
                <option value="">{t.all}</option>
                <option value="own">{t.own}</option>
                {data.owners.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </label>
          )}
          <Button type="submit">{t.show}</Button>
        </form>
        {empty ? (
          <p className="px-5 py-8 text-sm text-muted">{t.empty(year)}</p>
        ) : (
          <AnnualReportTables report={report} currency={data.settings.currency} locale={locale} />
        )}
        <div className="mt-4 border-t border-sand-200 px-5 pt-4">
          <AnnualReportHelp country={data.settings.country} locale={locale} />
        </div>
      </Card>
    </div>
  );
}
