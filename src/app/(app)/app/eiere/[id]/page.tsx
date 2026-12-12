import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnerDetail, type MonthSummary } from "@/components/accounting/OwnerViews";
import { loadAccounting } from "@/lib/accounting/source";
import { monthKey, parseMonth, recentMonths } from "@/lib/accounting/period";
import { computeOwnerStatement } from "@/lib/accounting/statement";
import { monthLabel } from "@/lib/accounting/format";
import { getLocale } from "@/i18n/server";
import { ownersText } from "@/i18n/messages/app/owners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: ownersText[await getLocale()].ownerTitle };
}

const TABS = ["oppgjor", "avtale", "eiendommer", "portal"] as const;

export default async function OwnerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ maaned?: string; fane?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [data, locale] = await Promise.all([loadAccounting(), getLocale()]);
  const owner = data.owners.find((o) => o.id === id);
  if (!owner) notFound();

  const status = (from: string) => data.statementStatus[`${owner.id}:${from}`] ?? "draft";
  const compute = (period: ReturnType<typeof parseMonth>) =>
    computeOwnerStatement({ owner, period, properties: data.properties, bookings: data.bookings, expenses: data.expenses, managerVatRegistered: data.settings.vatRegistered, country: data.settings.country, status: status(period.from) });

  // Standard: forrige måned (den som skal gjøres opp nå).
  const recent = recentMonths(data.today, 12);
  const period = parseMonth(sp.maaned, monthKey(recent[1]));
  const statement = compute(period);
  const months: MonthSummary[] = recent
    .map((p) => ({ p, st: compute(p) }))
    // Skjul tomme måneder bakover i tid (men vis alltid inneværende og forrige måned).
    .filter(({ p, st }, i) => i < 2 || monthKey(p) === monthKey(period) || st.totals.bookings > 0 || st.expenses.length > 0 || st.status !== "draft")
    .map(({ p, st }) => ({ key: monthKey(p), label: monthLabel(p.from, locale), payout: st.totals.payout, revenue: st.totals.revenue, bookings: st.totals.bookings, status: st.status }));

  return (
    <OwnerDetail
      owner={owner}
      properties={data.properties.filter((p) => p.ownerId === owner.id)}
      allProperties={data.properties}
      statement={statement}
      months={months}
      monthKey={monthKey(period)}
      orgName={data.settings.orgName}
      orgNumber={data.settings.orgNumber}
      mode={data.mode}
      currency={data.settings.currency}
      initialTab={(TABS as readonly string[]).includes(sp.fane ?? "") ? (sp.fane as (typeof TABS)[number]) : "oppgjor"}
    />
  );
}
