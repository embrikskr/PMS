"use client";
import { useMemo, useState } from "react";
import { addDays, differenceInCalendarDays, startOfMonth, startOfYear, subMonths } from "date-fns";
import Link from "next/link";
import { ArrowRight, Download, FileSpreadsheet, FileText } from "lucide-react";
import clsx from "clsx";
import { Button, Card, PageHeader, Tabs } from "@/components/app/ui";
import { d, kr } from "@/lib/app/format";
import { channelName } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import type { Booking } from "@/lib/app/types";

type ReportId = "property" | "channel" | "month" | "bookings" | "origin";
type PeriodId = "thisMonth" | "lastMonth" | "ytd" | "12m";

const REPORTS: { id: ReportId; title: string; text: string }[] = [
  { id: "property", title: "Per eiendom", text: "Inntekt, netter, belegg, snittpris og RevPAR" },
  { id: "channel", title: "Per kanal", text: "Inntekt, antall bookinger og provisjon" },
  { id: "month", title: "Per måned", text: "Utvikling i inntekt, belegg og snittpris" },
  { id: "bookings", title: "Alle bookinger", text: "Én linje per booking, klar for regnskap" },
  { id: "origin", title: "Gjester per land", text: "Hvor gjestene kommer fra" },
];

type Row = (string | number)[];

function toCsv(head: string[], rows: Row[]) {
  const esc = (v: string | number) => {
    const s = typeof v === "number" ? String(v).replace(".", ",") : v;
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Semikolon og BOM, så Excel med norsk oppsett åpner filen riktig.
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\n");
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { activeBookings, properties, today, getProperty, guestFor, monthlyRevenue } = useData();
  const [report, setReport] = useState<ReportId>("property");
  const [period, setPeriod] = useState<PeriodId>("lastMonth");
  const [propertyId, setPropertyId] = useState("all");
  const [from, to] = useMemo(() => {
    if (period === "thisMonth") return [startOfMonth(today), addDays(today, 1)];
    if (period === "lastMonth") return [startOfMonth(subMonths(today, 1)), startOfMonth(today)];
    if (period === "ytd") return [startOfYear(today), addDays(today, 1)];
    return [startOfMonth(subMonths(today, 11)), addDays(today, 1)];
  }, [period, today]);
  const days = Math.max(1, differenceInCalendarDays(to, from));

  const list = useMemo(
    () =>
      activeBookings.filter(
        (b) => (b.kind ?? "reservation") === "reservation" && b.checkIn >= from && b.checkIn < to && (propertyId === "all" || b.propertyId === propertyId),
      ),
    [activeBookings, from, to, propertyId],
  );
  const props = propertyId === "all" ? properties : properties.filter((p) => p.id === propertyId);

  const { head, rows, totals } = useMemo((): { head: string[]; rows: Row[]; totals?: Row } => {
    const sum = (bs: Booking[], f: (b: Booking) => number) => bs.reduce((s, b) => s + f(b), 0);
    if (report === "property") {
      const rows = props.map((p) => {
        const bs = list.filter((b) => b.propertyId === p.id);
        const nights = sum(bs, (b) => b.nights);
        const rev = sum(bs, (b) => b.accommodation);
        return [p.name, bs.length, nights, `${Math.min(100, Math.round((nights / days) * 100))} %`, nights ? Math.round(rev / nights) : 0, Math.round(rev / days), sum(bs, (b) => b.total)];
      });
      const n = sum(list, (b) => b.nights);
      const r = sum(list, (b) => b.accommodation);
      return {
        head: ["Eiendom", "Bookinger", "Netter", "Belegg", "Snittpris", "RevPAR", "Inntekt totalt"],
        rows,
        totals: ["Totalt", list.length, n, `${Math.min(100, Math.round((n / (days * Math.max(1, props.length))) * 100))} %`, n ? Math.round(r / n) : 0, Math.round(r / (days * Math.max(1, props.length))), sum(list, (b) => b.total)],
      };
    }
    if (report === "channel") {
      const chans = [...new Set(list.map((b) => b.channel))];
      const rows = chans
        .map((c) => {
          const bs = list.filter((b) => b.channel === c);
          return [channelName(c), bs.length, sum(bs, (b) => b.nights), sum(bs, (b) => b.total), sum(bs, (b) => b.channelFee), sum(bs, (b) => b.total - b.channelFee)];
        })
        .sort((a, b) => Number(b[3]) - Number(a[3]));
      return {
        head: ["Kanal", "Bookinger", "Netter", "Inntekt", "Provisjon", "Netto"],
        rows,
        totals: ["Totalt", list.length, sum(list, (b) => b.nights), sum(list, (b) => b.total), sum(list, (b) => b.channelFee), sum(list, (b) => b.total - b.channelFee)],
      };
    }
    if (report === "month") {
      return {
        head: ["Måned", "Inntekt", "I fjor", "Endring", "Belegg", "Snittpris"],
        rows: monthlyRevenue
          .filter((m) => m.month >= startOfMonth(from) && m.month < to)
          .map((m) => [d(m.month, "MMMM yyyy"), m.revenue, m.lastYear, m.lastYear ? `${Math.round(((m.revenue - m.lastYear) / m.lastYear) * 100)} %` : "–", `${m.occupancy} %`, m.adr]),
      };
    }
    if (report === "bookings") {
      return {
        head: ["Kode", "Gjest", "Eiendom", "Kanal", "Inn", "Ut", "Netter", "Overnatting", "Vask", "Avgifter", "Provisjon", "Totalt", "Betalt"],
        rows: [...list]
          .sort((a, b) => +a.checkIn - +b.checkIn)
          .map((b) => [b.code, guestFor(b).name, getProperty(b.propertyId).nickname, channelName(b.channel), d(b.checkIn, "dd.MM.yyyy"), d(b.checkOut, "dd.MM.yyyy"), b.nights, b.accommodation, b.cleaningFee, b.taxes, b.channelFee, b.total, b.paid]),
        totals: ["Totalt", "", "", "", "", "", sum(list, (b) => b.nights), sum(list, (b) => b.accommodation), sum(list, (b) => b.cleaningFee), sum(list, (b) => b.taxes), sum(list, (b) => b.channelFee), sum(list, (b) => b.total), sum(list, (b) => b.paid)],
      };
    }
    const m = new Map<string, { n: number; rev: number; nights: number }>();
    list.forEach((b) => {
      const g = guestFor(b);
      const k = `${g.flag} ${g.country}`;
      const cur = m.get(k) ?? { n: 0, rev: 0, nights: 0 };
      m.set(k, { n: cur.n + 1, rev: cur.rev + b.total, nights: cur.nights + b.nights });
    });
    return {
      head: ["Land", "Bookinger", "Netter", "Andel", "Inntekt"],
      rows: [...m.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, v.nights, `${Math.round((v.n / Math.max(1, list.length)) * 100)} %`, v.rev]),
    };
  }, [report, list, props, days, monthlyRevenue, from, to, guestFor, getProperty]);

  const moneyCols = new Set(["Snittpris", "RevPAR", "Inntekt totalt", "Inntekt", "Provisjon", "Netto", "I fjor", "Overnatting", "Vask", "Avgifter", "Totalt", "Betalt"]);
  const fmt = (h: string, v: string | number) => (typeof v === "number" && moneyCols.has(h) ? kr(v) : v);
  const title = REPORTS.find((r) => r.id === report)!.title;

  return (
    <div>
      <PageHeader
        title="Rapporter"
        subtitle="Ferdige rapporter for deg, eierne og regnskapsføreren. Alt kan lastes ned som CSV for Excel."
        actions={
          <Button variant="primary" onClick={() => download(`rapport-${report}-${d(from, "yyyy-MM-dd")}.csv`, toCsv(head, totals ? [...rows, totals] : rows))}>
            <Download className="h-4 w-4" />Last ned CSV
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <div className="h-fit space-y-4">
        <Card className="p-2">
          {REPORTS.map((r) => (
            <button
              key={r.id}
              onClick={() => setReport(r.id)}
              className={clsx("flex w-full items-start gap-3 rounded-xl p-3 text-left cursor-pointer", report === r.id ? "bg-fjord-50" : "hover:bg-sand-50")}
            >
              <FileSpreadsheet className={clsx("mt-0.5 h-4 w-4 shrink-0", report === r.id ? "text-fjord-600" : "text-muted")} />
              <span>
                <span className="block text-sm font-medium">{r.title}</span>
                <span className="block text-xs text-muted">{r.text}</span>
              </span>
            </button>
          ))}
        </Card>
        <Card className="p-2">
          <Link href="/app/rapporter/aarsrapport" className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-sand-50">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <span className="flex-1">
              <span className="block text-sm font-medium">Årsrapport til skattemeldingen</span>
              <span className="block text-xs text-muted">Leieinntekt per kanal, gebyrer, kostnader og utleiedøgn per eiendom og eier</span>
            </span>
            <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          </Link>
          <Link href="/app/okonomi?fane=besoksbidrag" className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-sand-50">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <span className="flex-1">
              <span className="block text-sm font-medium">Besøksbidrag per kommune</span>
              <span className="block text-xs text-muted">Månedsrapport for alle kanaler</span>
            </span>
            <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          </Link>
        </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center gap-3 border-b border-sand-200 p-4">
              <Tabs
                value={period}
                onChange={setPeriod}
                tabs={[
                  { id: "thisMonth", label: "Denne måneden" },
                  { id: "lastMonth", label: "Forrige måned" },
                  { id: "ytd", label: "Hittil i år" },
                  { id: "12m", label: "Siste 12 mnd" },
                ]}
              />
              <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none">
                <option value="all">Alle eiendommer</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <span className="ml-auto text-xs text-muted">
                {d(from)} – {d(addDays(to, -1))} · {list.length} bookinger
              </span>
            </div>
            <div className="px-5 pt-4">
              <h2 className="font-semibold">{title}</h2>
            </div>
            <div className="overflow-x-auto p-5 pt-3">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-sand-200 text-left text-xs text-muted">
                    {head.map((h, i) => (
                      <th key={h} className={clsx("py-2 pr-4 font-medium", i > 0 && "text-right")}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-sand-100">
                      {r.map((v, j) => (
                        <td key={j} className={clsx("py-2.5 pr-4", j === 0 ? "font-medium" : "text-right tabular-nums")}>{fmt(head[j], v)}</td>
                      ))}
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr><td colSpan={head.length} className="py-10 text-center text-muted">Ingen bookinger i perioden.</td></tr>
                  )}
                </tbody>
                {totals && rows.length > 0 && (
                  <tfoot>
                    <tr className="font-semibold">
                      {totals.map((v, j) => (
                        <td key={j} className={clsx("py-2.5 pr-4", j > 0 && "text-right tabular-nums")}>{fmt(head[j], v)}</td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </Card>

        </div>
      </div>
    </div>
  );
}
