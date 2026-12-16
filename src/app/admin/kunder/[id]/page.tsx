import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { getCustomer } from "@/lib/admin/customers";
import { formatMoney } from "@/lib/billing/money";
import { offerTotal } from "@/lib/billing/offers";
import { planName } from "@/lib/billing/plans";
import { channelLabel } from "@/lib/channels/manage";
import type { ChannelId } from "@/lib/channels/types";
import { requireAdminPage } from "../../guard";
import { ago, COUNTRY, dateShort } from "../../labels";
import { SubPill } from "../../SubPill";
import { emailCustomer } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kunde" };

const ROLE: Record<string, string> = { owner: "Eier", admin: "Admin", manager: "Leder", staff: "Ansatt", cleaner: "Renhold" };
const PROPERTY_STATUS: Record<string, string> = { draft: "Utkast", active: "Aktiv", inactive: "Inaktiv" };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-fjord-900">{children}</dd>
    </div>
  );
}

/** Én kunde: bedrift, brukere, eiendommer, kanaler, bookinger og abonnement. */
export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ epost?: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const { epost } = await searchParams;
  const c = await getCustomer(id);
  if (!c) notFound();
  const sub = c.subscription;

  return (
    <div>
      <Link href="/admin/kunder" className="text-sm text-muted hover:text-fjord-900">
        ← Kunder
      </Link>
      <div className="mt-2">
        <PageTitle
          title={c.name}
          actions={
            <Link
              href={`/admin/tilbud?org=${c.id}&navn=${encodeURIComponent(c.name)}&enheter=${Math.max(c.units, 1)}`}
              className="inline-flex h-9 items-center rounded-md bg-fjord-800 px-4 text-sm font-medium text-white hover:bg-fjord-700"
            >
              Lag tilbud
            </Link>
          }
        />
      </div>
      {c.demo && <p className="mb-4 rounded-md bg-sand-100 p-3 text-sm text-muted">Eksempelkunde: databasen er ikke koblet til her.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Panel className="p-4">
          <div className="text-xs text-muted">Enheter</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{c.units}</div>
          <div className="text-xs text-muted">{c.properties} eiendommer</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-muted">Per måned</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{c.monthly ? formatMoney(c.monthly, "NOK") : "–"}</div>
          <div className="text-xs text-muted">ekskl. mva</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-muted">Bookinger</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{c.bookings.total}</div>
          <div className="text-xs text-muted">
            {c.bookings.last30} siste 30 dager · {c.bookings.next30} neste 30
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-muted">Sist innlogget</div>
          <div className="mt-1 text-2xl font-semibold">{ago(c.lastSignInAt)}</div>
          <div className="text-xs text-muted">Kunde siden {dateShort(c.createdAt)}</div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Eiendommer</h2>
            <ul className="divide-y divide-sand-200 text-sm">
              {c.propertyList.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <div>
                    <span className="font-medium">{p.name}</span>
                    {p.city && <span className="text-muted"> · {p.city}</span>}
                  </div>
                  <div className="flex items-center gap-3 text-muted">
                    <span>{p.units} {p.units === 1 ? "enhet" : "enheter"}</span>
                    <Pill tone={p.status === "active" ? "green" : "neutral"}>{PROPERTY_STATUS[p.status] ?? p.status}</Pill>
                  </div>
                </li>
              ))}
              {c.propertyList.length === 0 && <li className="px-5 py-6 text-muted">Ingen eiendommer lagt inn ennå.</li>}
            </ul>
          </Panel>

          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Kanaler</h2>
            <ul className="divide-y divide-sand-200 text-sm">
              {c.channels.map((ch) => (
                <li key={ch.channel} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <span className="font-medium">{channelLabel(ch.channel as ChannelId)}</span>
                  <div className="flex items-center gap-3 text-muted">
                    <span>{ch.count} koblet</span>
                    <span>Synket {ago(ch.lastSyncAt).toLowerCase()}</span>
                    {ch.failing > 0 && <Pill tone="red">{ch.failing} feiler</Pill>}
                  </div>
                </li>
              ))}
              {c.channels.length === 0 && <li className="px-5 py-6 text-muted">Ingen kanaler koblet til ennå.</li>}
            </ul>
          </Panel>

          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Brukere</h2>
            <ul className="divide-y divide-sand-200 text-sm">
              {c.members.map((m) => (
                <li key={m.userId} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{m.name ?? m.email ?? "Ukjent"}</div>
                    {m.name && m.email && <div className="truncate text-xs text-muted">{m.email}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-muted">
                    <span>{ROLE[m.role] ?? m.role}</span>
                    <span>{ago(m.lastSignInAt)}</span>
                    {!m.confirmed && <Pill tone="amber">E-post ikke bekreftet</Pill>}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel>
            <dl className="grid gap-3 p-5">
              <Fact label="Abonnement">
                <span className="flex items-center gap-2">
                  {planName(sub?.plan ?? c.plan)} <SubPill c={c} />
                </span>
              </Fact>
              {sub && (
                <Fact label="Enheter i abonnementet">
                  <span className="flex items-center gap-2">
                    {sub.units}
                    {c.units > sub.units && <Pill tone="amber">Har {c.units} i bruk</Pill>}
                  </span>
                </Fact>
              )}
              {sub?.currentPeriodEnd && (
                <Fact label={sub.cancelAtPeriodEnd ? "Avsluttes" : "Neste trekk"}>{dateShort(sub.currentPeriodEnd)}</Fact>
              )}
              <Fact label="Land">{COUNTRY[c.country] ?? c.country}</Fact>
              {c.orgNumber && <Fact label="Org.nr.">{c.orgNumber}</Fact>}
              {c.email && (
                <Fact label="E-post">
                  <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a>
                </Fact>
              )}
              {c.phone && <Fact label="Telefon">{c.phone}</Fact>}
            </dl>
          </Panel>

          <Panel>
            <form id="epost" action={emailCustomer} className="scroll-mt-6 space-y-3 p-5">
              <h2 className="text-[15px] font-semibold">Send e-post</h2>
              <input type="hidden" name="id" value={c.id} />
              <select name="to" required className="block w-full rounded-md border border-sand-300 bg-white px-2.5 py-1.5 text-sm">
                {c.members.filter((m) => m.email).map((m) => (
                  <option key={m.userId} value={m.email!}>{m.email}</option>
                ))}
              </select>
              <input name="subject" required placeholder="Emne" className="block w-full rounded-md border border-sand-300 bg-white px-2.5 py-1.5 text-sm" />
              <textarea name="body" required rows={5} placeholder="Melding" className="block w-full rounded-md border border-sand-300 bg-white px-2.5 py-1.5 text-sm" />
              <div className="flex items-center gap-3">
                <button className="h-8 rounded-md bg-fjord-800 px-3 text-sm font-medium text-white hover:bg-fjord-700">Send</button>
                {epost === "sendt" && <span className="text-xs text-emerald-700">Sendt. Svar kommer til din innboks.</span>}
                {epost === "demo" && <span className="text-xs text-amber-800">E-post er ikke satt opp, så ingenting ble sendt.</span>}
                {epost === "feil" && <span className="text-xs text-rose-700">Kunne ikke sende.</span>}
              </div>
            </form>
          </Panel>

          <Panel>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">Tilbud</h2>
            <ul className="divide-y divide-sand-200 text-sm">
              {c.offers.map((o) => (
                <li key={o.id} className="px-5 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{planName(o.plan)}</span>
                    <Pill tone={o.status === "accepted" ? "green" : o.status === "sent" ? "blue" : "neutral"}>
                      {{ sent: "Sendt", accepted: "Godtatt", withdrawn: "Trukket", expired: "Utløpt" }[o.status]}
                    </Pill>
                  </div>
                  <div className="text-xs text-muted">
                    {formatMoney(offerTotal(o), "NOK")} per {o.interval === "year" ? "år" : "måned"} · {o.units} enheter
                  </div>
                </li>
              ))}
              {c.offers.length === 0 && <li className="px-5 py-6 text-muted">Ingen tilbud.</li>}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
