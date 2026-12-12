import type { Metadata } from "next";
import { FinanceView } from "@/components/accounting/FinanceView";
import { ACCOUNT_NAMES } from "@/lib/accounting/accounts";
import { buildJournal, trialBalance } from "@/lib/accounting/ledger";
import { monthKey, monthPeriod, parseMonth, recentMonths, termOf } from "@/lib/accounting/period";
import { computeProfitAndLoss, computeVatReport } from "@/lib/accounting/reports";
import { computeLevyMonthReport, levyDueDate } from "@/lib/accounting/visitor-levy";
import { loadAccounting } from "@/lib/accounting/source";
import { monthLabel, monthName } from "@/lib/accounting/format";
import { getLocale } from "@/i18n/server";
import { financeText } from "@/i18n/messages/app/finance";

export async function generateMetadata(): Promise<Metadata> {
  return { title: financeText[await getLocale()].title };
}

const TABS = ["oversikt", "utgifter", "mva", "besoksbidrag", "eksport"] as const;
type Tab = (typeof TABS)[number];

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ maaned?: string; termin?: string; fane?: string }> }) {
  const sp = await searchParams;
  const [data, locale] = await Promise.all([loadAccounting(), getLocale()]);
  const t = financeText[locale];
  // Månedsnavn og terminer på brukerens språk (periodene fra lib har norske navn).
  const label = (p: { from: string }) => monthLabel(p.from, locale);
  const period = parseMonth(sp.maaned, data.today.slice(0, 7));

  // Måneder å velge mellom: 12 tilbake og 3 fram (besøksbidrag for kommende opphold).
  const [y, m] = data.today.split("-").map(Number);
  const future = [3, 2, 1].map((n) => {
    const mm = ((m - 1 + n) % 12) + 1;
    return monthPeriod(y + Math.floor((m - 1 + n) / 12), mm);
  });
  const monthOptions = [...future, ...recentMonths(data.today, 12)].map((p) => ({ key: monthKey(p), label: label(p) }));

  const chart = recentMonths(period.from, 6)
    .reverse()
    .map((p) => {
      const pl = computeProfitAndLoss(data, p);
      return { key: monthKey(p), label: label(p).split(" ")[0].slice(0, 3), revenue: pl.revenue, costs: pl.costs, gbv: pl.grossBookingValue };
    });
  const pl = computeProfitAndLoss(data, period);
  const prevPl = computeProfitAndLoss(data, recentMonths(period.from, 2)[1]);

  const cur = termOf(data.today);
  const termOptions = Array.from({ length: 6 }, (_, i) => {
    let term = cur.term - i;
    let yy = cur.year;
    while (term <= 0) {
      term += 6;
      yy -= 1;
    }
    return { key: `${yy}-${term}`, label: t.vat.termLabel(term, yy, monthName((term - 1) * 2 + 1, locale), monthName((term - 1) * 2 + 2, locale)) };
  });
  const [ty, tt] = (/^\d{4}-[1-6]$/.test(sp.termin ?? "") ? sp.termin! : termOptions[0].key).split("-").map(Number);
  const vat = computeVatReport(data, ty, tt);
  const levy = computeLevyMonthReport(
    { properties: data.properties, bookings: data.bookings, owners: data.owners, orgVatRegistered: data.settings.vatRegistered },
    period,
    { customRules: data.compliance.customRules, channelCollects: data.compliance.channelCollects, pricesIncludeVat: data.settings.pricesIncludeVat },
  );

  const journal = buildJournal(data, period);
  const balance = trialBalance(journal, data.settings.accounts.outputVat, data.settings.accounts.inputVat);

  const perProperty = data.properties
    .map((p) => {
      const pl2 = computeProfitAndLoss({ ...data, properties: [p], bookings: data.bookings.filter((b) => b.propertyId === p.id), expenses: data.expenses.filter((e) => e.propertyId === p.id) }, period);
      const owner = data.owners.find((o) => o.id === p.ownerId);
      return { id: p.id, name: p.nickname, image: p.image, owner: owner?.name ?? null, gbv: pl2.grossBookingValue, nights: pl2.nights };
    })
    .sort((a, b) => b.gbv - a.gbv);

  return (
    <FinanceView
      mode={data.mode}
      initialTab={(TABS as readonly string[]).includes(sp.fane ?? "") ? (sp.fane as Tab) : "oversikt"}
      month={{ key: monthKey(period), label: label(period), from: period.from, to: period.to }}
      monthOptions={monthOptions}
      termKey={`${ty}-${tt}`}
      termOptions={termOptions}
      pl={pl}
      prevPl={prevPl}
      chart={chart}
      perProperty={perProperty}
      expenses={[...data.expenses].sort((a, b) => (a.date < b.date ? 1 : -1))}
      properties={data.properties.map((p) => ({ id: p.id, name: p.nickname, ownerId: p.ownerId }))}
      owners={data.owners.map((o) => ({ id: o.id, name: o.name }))}
      vat={vat}
      vatRegistered={data.settings.vatRegistered}
      levy={levy}
      levyDueDate={levyDueDate(period, data.settings.vatRegistered)}
      currency={data.settings.currency}
      country={data.settings.country}
      journal={journal}
      balance={balance}
      accountNames={ACCOUNT_NAMES}
      accounts={data.settings.accounts}
    />
  );
}
