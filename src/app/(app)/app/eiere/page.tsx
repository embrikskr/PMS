import type { Metadata } from "next";
import { OwnersList, type OwnerRow } from "@/components/accounting/OwnerViews";
import { loadAccounting } from "@/lib/accounting/source";
import { monthPeriod, recentMonths } from "@/lib/accounting/period";
import { computeOwnerStatement } from "@/lib/accounting/statement";
import { monthLabel } from "@/lib/accounting/format";
import { getLocale } from "@/i18n/server";
import { ownersText } from "@/i18n/messages/app/owners";

export async function generateMetadata(): Promise<Metadata> {
  return { title: ownersText[await getLocale()].title };
}

export default async function OwnersPage() {
  const [data, locale] = await Promise.all([loadAccounting(), getLocale()]);
  const [current, previous] = recentMonths(data.today, 2);
  const year = Number(data.today.slice(0, 4));
  const monthsThisYear = Array.from({ length: Number(data.today.slice(5, 7)) }, (_, i) => monthPeriod(year, i + 1));
  const statementFor = (ownerId: string, period: typeof current) => {
    const owner = data.owners.find((o) => o.id === ownerId)!;
    return computeOwnerStatement({
      owner,
      period,
      properties: data.properties,
      bookings: data.bookings,
      expenses: data.expenses,
      managerVatRegistered: data.settings.vatRegistered, country: data.settings.country,
      status: data.statementStatus[`${ownerId}:${period.from}`] ?? "draft",
    });
  };
  const rows: OwnerRow[] = data.owners.map((owner) => ({
    owner,
    properties: data.properties.filter((p) => p.ownerId === owner.id),
    current: statementFor(owner.id, current),
    previous: statementFor(owner.id, previous),
    ytdPayout: monthsThisYear.reduce((s, m) => s + Math.max(0, statementFor(owner.id, m).totals.payout), 0),
  }));
  return <OwnersList rows={rows} unassigned={data.properties.filter((p) => !p.ownerId)} monthLabel={monthLabel(current.from, locale)} prevLabel={monthLabel(previous.from, locale)} mode={data.mode} currency={data.settings.currency} />;
}
