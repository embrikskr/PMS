import Link from "next/link";
import { PageTitle, Panel } from "@/components/payments/ui";
import { listCustomers, type CustomerRow } from "@/lib/admin/customers";
import { formatMoney } from "@/lib/billing/money";
import { planName } from "@/lib/billing/plans";
import { reportError } from "@/lib/observability";
import { requireAdminPage } from "../guard";
import { ago, COUNTRY, dateShort } from "../labels";
import { SubPill } from "../SubPill";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kunder" };

/** Alle kundene (bedriftene) med plan, enheter, betaling og sist innlogget. */
export default async function CustomersPage() {
  await requireAdminPage();
  let failed: string | null = null;
  const customers = await listCustomers().catch(async (err): Promise<CustomerRow[]> => {
    failed = err instanceof Error ? err.message : "Ukjent feil";
    await reportError(err, { area: "other", where: "admin.kunder" });
    return [];
  });
  const demo = customers.some((c) => c.demo);

  return (
    <div>
      <PageTitle title="Kunder" />
      {demo && <p className="mb-4 rounded-md bg-sand-100 p-3 text-sm text-muted">Eksempelkunder: databasen er ikke koblet til her.</p>}
      {failed && <p className="mb-4 rounded-md bg-rose-50 p-3 text-sm text-rose-800">Kunne ikke hente kundene: {failed}</p>}
      <Panel className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-sand-200 text-left text-xs text-muted">
              <th className="px-5 py-3 font-medium">Kunde</th>
              <th className="px-3 py-3 font-medium">Plan</th>
              <th className="px-3 py-3 text-right font-medium">Enheter</th>
              <th className="px-3 py-3 text-right font-medium">Per måned</th>
              <th className="px-3 py-3 font-medium">Sist innlogget</th>
              <th className="px-5 py-3 font-medium">Opprettet</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-sand-50">
                <td className="px-5 py-3">
                  <Link href={`/admin/kunder/${c.id}`} className="font-medium text-fjord-900 hover:underline">
                    {c.name}
                  </Link>
                  <div className="text-xs text-muted">
                    {c.ownerEmail ?? "Ingen bruker"} · {COUNTRY[c.country] ?? c.country}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <span>{planName(c.subscription?.plan ?? c.plan)}</span>
                    <SubPill c={c} />
                  </div>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{c.units}</td>
                <td className="px-3 py-3 text-right tabular-nums">{c.monthly ? formatMoney(c.monthly, "NOK") : "–"}</td>
                <td className="px-3 py-3 text-muted">{ago(c.lastSignInAt)}</td>
                <td className="px-5 py-3 text-muted">{dateShort(c.createdAt)}</td>
              </tr>
            ))}
            {customers.length === 0 && !failed && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-muted">
                  Ingen kunder ennå. <Link href="/admin/tilgang" className="text-fjord-700 hover:underline">Gi noen tilgang</Link>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
