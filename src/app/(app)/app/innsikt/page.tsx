"use client";
import { useMemo } from "react";
import { addDays, differenceInCalendarDays } from "date-fns";
import { BarChart3, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, Card, CardHeader, Empty, PageHeader, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { d, kr } from "@/lib/app/format";
import { useAppT } from "@/components/app/AppI18n";
import { reportsText } from "@/i18n/messages/app/reports";
import { channelLabel } from "@/i18n/messages/app/bookings";
import { MONTH_SHORT } from "../kalender/fmt";
import { useAiDrawer } from "@/components/app/AiDrawer";
import { useData } from "@/lib/app/store";

const tooltip = { borderRadius: 12, border: "1px solid #ede7db", fontSize: 12 };

export default function InsightsPage() {
  const { guestFor, activeBookings, monthlyRevenue, properties, today, channelMix, occupancy } = useData();
  const ai = useAiDrawer();
  const { locale } = useAppT();
  const t = reportsText[locale].insights;
  const occ = properties.map((p) => ({ name: p.nickname, value: Math.round(occupancy(addDays(today, -30), 60, p.id)) })).sort((a, b) => b.value - a.value);
  const lead = useMemo(() => {
    const buckets = [["0–7", 0, 7], ["8–30", 8, 30], ["31–60", 31, 60], ["61+", 61, 999]] as const;
    return buckets.map(([span, a, b]) => ({ name: t.days(span), value: activeBookings.filter((x) => { const l = differenceInCalendarDays(x.checkIn, x.createdAt); return l >= a && l <= b; }).length }));
  }, [activeBookings, t]);
  const los = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ name: t.nights(`${n}${n === 7 ? "+" : ""}`), value: activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation" && (n === 7 ? b.nights >= 7 : b.nights === n)).length }));
  const origin = useMemo(() => {
    const m = new Map<string, number>();
    // Bare gjester der vi vet landet. Blokkeringer og ukjente telles ikke.
    activeBookings.forEach((b) => { const g = guestFor(b); if (!g.country || (b.kind ?? "reservation") !== "reservation") return; m.set(`${g.flag} ${g.country}`, (m.get(`${g.flag} ${g.country}`) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
  }, [activeBookings, guestFor]);
  const mix = channelMix(addDays(today, -90), addDays(today, 90));
  const totalOrigin = origin.reduce((s, [, v]) => s + v, 0);
  const trend = monthlyRevenue.map((m) => ({ name: d(m.month, MONTH_SHORT), occupancy: m.occupancy, adr: m.adr }));

  // Alle tall regnes fra egne bookinger. Uten bookinger vises en tom tilstand, ikke eksempeltall.
  const stays = activeBookings.filter((b) => (b.kind ?? "reservation") === "reservation");
  if (stays.length === 0) {
    return (
      <div>
        <PageHeader title={t.title} translated />
        <Card>
          <Empty icon={<BarChart3 className="h-6 w-6" />} title={t.emptyTitle} text={t.emptyText} />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t.title} translated actions={<Button onClick={() => ai.open(t.aiPrompt)}><Sparkles className="h-4 w-4" />{t.askAi}</Button>} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={t.occByProperty} subtitle={t.occByPropertySub} />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={occ} layout="vertical" margin={{ left: 16, right: 24 }}>
                <CartesianGrid horizontal={false} stroke="#ede7db" />
                <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} unit=" %" />
                <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={90} tick={{ fontSize: 12, fill: "#12201f" }} />
                <Tooltip formatter={(v) => `${v} %`} contentStyle={tooltip} />
                <Bar dataKey="value" name={t.occupancy} radius={[0, 6, 6, 0]}>
                  {occ.map((o) => <Cell key={o.name} fill={o.value > 75 ? "#386db2" : o.value > 55 ? "#96b5de" : "#f5a23a"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.trendTitle} subtitle={t.trendSub} />
          <div className="h-72 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ left: 8, right: 8 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis yAxisId="l" tickLine={false} axisLine={false} width={36} unit="%" tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis yAxisId="r" orientation="right" tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Line yAxisId="l" dataKey="occupancy" name={t.occupancy} stroke="#386db2" strokeWidth={2.5} dot={false} />
                <Line yAxisId="r" dataKey="adr" name={t.avgPrice} stroke="#f5a23a" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.leadTitle} />
          <div className="h-56 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lead} margin={{ left: 0, right: 16 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Bar dataKey="value" name={t.bookings} fill="#3f8f89" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.stayLength} />
          <div className="h-56 px-2 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={los} margin={{ left: 0, right: 16 }}>
                <CartesianGrid vertical={false} stroke="#ede7db" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <YAxis tickLine={false} axisLine={false} width={30} tick={{ fontSize: 11, fill: "#5b6b69" }} />
                <Tooltip contentStyle={tooltip} />
                <Bar dataKey="value" name={t.bookings} fill="#f5a23a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title={t.originTitle} />
          <ul className="space-y-3 px-5 pb-5">
            {origin.length === 0 && <li className="text-sm text-muted">{t.originEmpty}</li>}
            {origin.map(([name, v]) => (
              <li key={name}>
                <div className="mb-1 flex justify-between text-sm"><span>{name}</span><span className="tabular-nums text-muted">{Math.round((v / totalOrigin) * 100)} %</span></div>
                <Progress value={(v / origin[0][1]) * 100} />
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title={t.channelTitle} subtitle={t.channelSub} />
          <table className="w-full text-sm">
            <thead><tr className="border-y border-sand-200 text-left text-xs text-muted"><th className="px-5 py-2 font-medium">{t.thChannel}</th><th className="px-5 py-2 font-medium">{t.thBookings}</th><th className="px-5 py-2 font-medium">{t.thAvg}</th><th className="px-5 py-2 text-right font-medium">{t.thRevenue}</th></tr></thead>
            <tbody>
              {mix.map((m) => (
                <tr key={m.channel} className="border-b border-sand-100">
                  <td className="px-5 py-3"><span className="flex items-center gap-2"><ChannelIcon channel={m.channel} size={22} />{channelLabel(m.channel, locale)}</span></td>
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
