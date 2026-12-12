"use client";
import { useMemo, useState } from "react";
import { addDays } from "date-fns";
import { Download, FileText, Plus, Receipt, Send, Landmark, ArrowDownLeft } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Badge, Button, Card, CardHeader, PageHeader, Photo, Stat, Tabs } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr } from "@/lib/app/format";
import type { ChannelId } from "@/lib/app/types";
import { channelName, img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

type Tab = "oversikt" | "utbetalinger" | "eiere" | "utgifter";

export default function FinancePage() {
  const { activeBookings, expenses, getProperty, monthlyRevenue, properties, today, revenueBetween } = useData();
  const [tab, setTab] = useState<Tab>("oversikt");
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const monthBookings = activeBookings.filter((b) => b.checkIn >= monthStart && b.checkIn < monthEnd);
  const gross = monthBookings.reduce((s, b) => s + b.total, 0);
  const fees = monthBookings.reduce((s, b) => s + b.channelFee, 0);
  const cost = expenses.reduce((s, e) => s + e.amount, 0) + monthBookings.reduce((s, b) => s + b.cleaningFee * 0.75, 0);
  const net = gross - fees - cost;

  const chart = monthlyRevenue.slice(-6).map((m) => ({ name: d(m.month, "MMM"), Inntekt: m.revenue, Kostnader: Math.round(m.revenue * 0.31), Netto: Math.round(m.revenue * 0.69) }));

  return (
    <div>
      <PageHeader
        title="Økonomi"
        subtitle={`${d(today, "MMMM yyyy")} · Eksport til Fiken, Tripletex og PowerOffice`}
        actions={
          <>
            <Tabs value={tab} onChange={setTab} tabs={[{ id: "oversikt", label: "Oversikt" }, { id: "utbetalinger", label: "Utbetalinger" }, { id: "eiere", label: "Eieroppgjør" }, { id: "utgifter", label: "Utgifter" }]} />
            <Button><Download className="h-4 w-4" />Eksporter</Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Brutto bookingverdi" value={kr(gross)} delta={14.2} hint="mot forrige måned" />
        <Stat label="Kanalprovisjon" value={kr(fees)} hint={`${((fees / gross) * 100).toFixed(1)} % av brutto`} />
        <Stat label="Driftskostnader" value={kr(cost)} hint="renhold, strøm, vedlikehold" />
        <Stat label="Netto resultat" value={kr(net)} delta={11.6} hint="mot forrige måned" />
      </div>

      {tab === "oversikt" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Resultat siste 6 måneder" />
            <div className="h-72 px-2 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: 8, right: 16 }}>
                  <CartesianGrid vertical={false} stroke="#ede7db" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                  <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#5b6b69" }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(v) => kr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Inntekt" fill="#23716c" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Kostnader" fill="#e8b04b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card>
            <CardHeader title="Per eiendom denne måneden" />
            <ul className="space-y-1 px-3 pb-3">
              {properties
                .map((p) => ({ p, rev: revenueBetween(monthStart, monthEnd, p.id) }))
                .sort((a, b) => b.rev - a.rev)
                .map(({ p, rev }) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-xl p-2 text-sm">
                    <Photo src={img(p.images[0], 120)} alt="" className="h-8 w-8 rounded-md" />
                    <span className="flex-1 truncate">{p.nickname}</span>
                    <span className="font-medium tabular-nums">{kr(rev)}</span>
                  </li>
                ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "utbetalinger" && <Payouts />}
      {tab === "eiere" && <Owners />}
      {tab === "utgifter" && (
        <Card>
          <CardHeader title="Utgifter" action={<Button size="sm" variant="primary"><Plus className="h-3.5 w-3.5" />Ny utgift</Button>} />
          <table className="w-full text-sm">
            <thead><tr className="border-y border-sand-200 text-left text-xs text-muted"><th className="px-5 py-2 font-medium">Dato</th><th className="px-5 py-2 font-medium">Eiendom</th><th className="px-5 py-2 font-medium">Kategori</th><th className="px-5 py-2 font-medium">Beskrivelse</th><th className="px-5 py-2 text-right font-medium">Beløp</th></tr></thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} className="border-b border-sand-100">
                  <td className="px-5 py-3 text-muted">{d(e.date)}</td>
                  <td className="px-5 py-3">{getProperty(e.propertyId).nickname}</td>
                  <td className="px-5 py-3"><Badge>{e.category}</Badge></td>
                  <td className="px-5 py-3">{e.description} <Receipt className="ml-1 inline h-3.5 w-3.5 text-muted" /></td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">{kr(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function Payouts() {
  const { activeBookings, today } = useData();
  const rows = useMemo(() => {
    const chans: ChannelId[] = ["airbnb", "booking", "vrbo", "expedia", "direct"];
    return chans.flatMap((c, i) =>
      [0, 1].map((k) => {
        const list = activeBookings.filter((b) => b.channel === c && b.checkIn < today && b.checkIn > addDays(today, -14 * (k + 1)) && b.checkIn <= addDays(today, -14 * k));
        const amount = list.reduce((s, b) => s + b.total - b.channelFee, 0);
        return { id: `${c}-${k}`, channel: c, date: addDays(today, -(i + 1) - k * 14), count: list.length, amount, status: k === 0 && i === 0 ? "På vei" : "Mottatt" };
      }),
    ).filter((r) => r.amount > 0);
  }, [activeBookings, today]);
  return (
    <Card>
      <CardHeader title="Utbetalinger fra kanaler" subtitle="Avstemmes automatisk mot bankkontoen din" icon={<Landmark className="h-4 w-4 text-fjord-500" />} />
      <table className="w-full text-sm">
        <thead><tr className="border-y border-sand-200 text-left text-xs text-muted"><th className="px-5 py-2 font-medium">Kanal</th><th className="px-5 py-2 font-medium">Dato</th><th className="px-5 py-2 font-medium">Bookinger</th><th className="px-5 py-2 font-medium">Status</th><th className="px-5 py-2 text-right font-medium">Beløp</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-sand-100">
              <td className="px-5 py-3"><span className="flex items-center gap-2"><ChannelIcon channel={r.channel} size={22} />{r.channel === "direct" ? "Vipps / Stripe" : channelName(r.channel)}</span></td>
              <td className="px-5 py-3 text-muted">{d(r.date)}</td>
              <td className="px-5 py-3">{r.count}</td>
              <td className="px-5 py-3"><Badge tone={r.status === "Mottatt" ? "green" : "blue"}><ArrowDownLeft className="h-3 w-3" />{r.status}</Badge></td>
              <td className="px-5 py-3 text-right font-medium tabular-nums">{kr(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Owners() {
  const { properties, today, revenueBetween } = useData();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const owners = Array.from(new Set(properties.filter((p) => p.owner !== "Egen").map((p) => p.owner)));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {owners.map((o) => {
        const props = properties.filter((p) => p.owner === o);
        const rev = props.reduce((s, p) => s + revenueBetween(monthStart, monthEnd, p.id), 0);
        const commission = Math.round(rev * 0.2);
        const costs = Math.round(rev * 0.08);
        return (
          <Card key={o} className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">{o}</p>
                <p className="text-xs text-muted">{props.map((p) => p.nickname).join(", ")}</p>
              </div>
              <Badge tone="amber">Utkast</Badge>
            </div>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Leieinntekter</dt><dd className="tabular-nums">{kr(rev)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Forvalterhonorar 20 %</dt><dd className="tabular-nums">−{kr(commission)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Utlegg (renhold, forbruk)</dt><dd className="tabular-nums">−{kr(costs)}</dd></div>
              <div className="flex justify-between border-t border-sand-200 pt-1.5 font-semibold"><dt>Til utbetaling</dt><dd className="tabular-nums">{kr(rev - commission - costs)}</dd></div>
            </dl>
            <div className="mt-4 flex gap-2">
              <Button size="sm"><FileText className="h-3.5 w-3.5" />Forhåndsvis PDF</Button>
              <Button size="sm" variant="primary"><Send className="h-3.5 w-3.5" />Send til eier</Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
