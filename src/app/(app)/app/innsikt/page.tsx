"use client";
import { useMemo } from "react";
import { addDays, differenceInCalendarDays } from "date-fns";
import { BarChart3, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, CardHeader, Empty, PageHeader, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr } from "@/lib/app/format";
import { useAiDrawer } from "@/components/app/AiDrawer";
import { channelName } from "@/lib/app/data";
import { useData } from "@/lib/app/store";

const tooltip = { borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 };

export default function InsightsPage() {
  const { guestFor, activeBookings, monthlyRevenue, properties, today, channelMix, occupancy } = useData();
  const ai = useAiDrawer();
  const occ = properties.map((p) => ({ name: p.nickname, value: Math.round(occupancy(addDays(today, -30), 60, p.id)) })).sort((a, b) => b.value - a.value);
  const lead = useMemo(() => {
    const buckets = [["0–7 d", 0, 7], ["8–30 d", 8, 30], ["31–60 d", 31, 60], ["61+ d", 61, 999]] as const;
    return buckets.map(([name, a, b]) => ({ name, value: activeBookings.filter((x) => { const l = differenceInCalendarDays(x.checkIn, x.createdAt); return l >= a && l <= b; }).length }));
  }, [activeBookings]);
  const los = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ name: `${n}${n === 7 ? "+" : ""} n`, value: activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation" && (n === 7 ? b.nights >= 7 : b.nights === n)).length }));
  const origin = useMemo(() => {
    const m = new Map<string, number>();
    // Bare gjester der vi vet landet. Blokkeringer og ukjente telles ikke.
    activeBookings.forEach((b) => { const g = guestFor(b); if (!g.country || (b.kind ?? "reservation") !== "reservation") return; m.set(`${g.flag} ${g.country}`, (m.get(`${g.flag} ${g.country}`) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
  }, [activeBookings, guestFor]);
  const mix = channelMix(addDays(today, -90), addDays(today, 90));
  const totalOrigin = origin.reduce((s, [, v]) => s + v, 0);
  const trend = monthlyRevenue.map((m) => ({ name: d(m.month, "MMM"), Belegg: m.occupancy, ADR: m.adr }));

  // Alle tall regnes fra egne bookinger. Uten bookinger vises en tom tilstand, ikke eksempeltall.
  const stays = activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation");
  if (stays.length === 0) {
    return (
      <div>
        <PageHeader title="Innsikt" />
        <Card>
          <Empty icon={<BarChart3 className="h-6 w-6" />} title="Ingen tall ennå" text="Innsikten bygger på bookingene dine. Den fylles når de første bookingene er inne." />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Innsikt" actions={<Button onClick={() => ai.open("Hva bør jeg gjøre for å øke inntektene neste måned?")}><Sparkles className="h-4 w-4" />Spør AI om tallene</Button>} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Belegg per eiendom" subtitle="Siste 30 + neste 30 dager" />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={occ} layout="vertical" margin={{ left: 16, right: 24 }}>
                <CartesianGrid horizontal={false} stroke="#ede7db" />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} unit=" %" />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={90} tick={{ fontSize: 12, fill: "#12201f" }} />
                <Tooltip formatter={(v) => `${v} %`} contentStyle={tooltip} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {occ.map((o) => <Cell key={o.name} fill={o.value > 75 ? "#4a82cd" : o.value > 55 ? "#94b6e2" : "#f5a23a"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Belegg og snittpris over tid" subtitle="Siste 12 måneder" />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ left: 8, right: 8 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis yAxisId="l" tickLine={false} axisLine={false} width={36} unit="%" tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Line yAxisId="l" dataKey="Belegg" stroke="#4a82cd" strokeWidth={2.5} dot={false} />
                <Line yAxisId="r" dataKey="ADR" name="Snittpris" stroke="#f5a23a" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Hvor tidlig booker gjestene?" />
          <div className="h-56 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lead} margin={{ left: 0, right: 16 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Bar dataKey="value" name="Bookinger" fill="#3f8f89" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Lengde på opphold" />
          <div className="h-56 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={los} margin={{ left: 0, right: 16 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Bar dataKey="value" name="Bookinger" fill="#f5a23a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Hvor kommer gjestene fra?" />
          <ul className="space-y-3 px-5 pb-5">
            {origin.length === 0 && <li className="text-sm text-muted">Vi mangler land på gjestene så langt.</li>}
            {origin.map(([name, v]) => (
              <li key={name}>
                <div className="mb-1 flex justify-between text-sm"><span>{name}</span><span className="tabular-nums text-muted">{Math.round((v / totalOrigin) * 100)} %</span></div>
                <Progress value={(v / origin[0][1]) * 100} />
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Kanalytelse" subtitle="±90 dager" />
          <table className="w-full text-sm">
            <thead><tr className="border-y border-sand-200 text-left text-xs text-muted"><th className="px-5 py-2 font-medium">Kanal</th><th className="px-5 py-2 font-medium">Bookinger</th><th className="px-5 py-2 font-medium">Snitt per booking</th><th className="px-5 py-2 text-right font-medium">Omsetning</th></tr></thead>
            <tbody>
              {mix.map((m) => (
                <tr key={m.channel} className="border-b border-sand-100">
                  <td className="px-5 py-3"><span className="flex items-center gap-2"><ChannelIcon channel={m.channel} size={22} />{channelName(m.channel)}</span></td>
                  <td className="px-5 py-3 tabular-nums">{m.count}</td>
                  <td className="px-5 py-3 tabular-nums">{kr(m.count ? m.revenue / m.count : 0)}</td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">{kr(m.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
