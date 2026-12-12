"use client";
import { useMemo, useState } from "react";
import { addDays, differenceInCalendarDays, startOfMonth, startOfYear, subMonths } from "date-fns";
import Link from "next/link";
import { ArrowRight, Download, FileSpreadsheet, FileText } from "lucide-react";
import clsx from "clsx";
import { Button, Card, PageHeader, Tabs } from "@/components/app/ui";
import { d, kr } from "@/lib/app/format";
import { useAppT } from "@/components/app/AppI18n";
import { reportsText } from "@/i18n/messages/app/reports";
import { channelLabel } from "@/i18n/messages/app/bookings";
import { MONTH_YEAR, dateFmt } from "../kalender/fmt";
import { useData } from "@/lib/app/store";
import type { Booking } from "@/lib/app/types";

type ReportId = "property" | "channel" | "month" | "bookings" | "origin";
type PeriodId = "thisMonth" | "lastMonth" | "ytd" | "12m";

const REPORT_IDS: ReportId[] = ["property", "channel", "month", "bookings", "origin"];

type Row = (string | number)[];
/** Kolonne i rapporten. money = tallene er beløp og vises i organisasjonens valuta. */
type Col = { label: string; money?: boolean };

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
  const { locale } = useAppT();
  const t = reportsText[locale].reports;
  const c = t.cols;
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

  const { cols, rows, totals } = useMemo((): { cols: Col[]; rows: Row[]; totals?: Row } => {
    const m$ = (label: string): Col => ({ label, money: true });
    const txt = (label: string): Col => ({ label });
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
        cols: [txt(c.property), txt(c.bookings), txt(c.nights), txt(c.occupancy), m$(c.avgPrice), m$(c.revpar), m$(c.revenueTotal)],
        rows,
        totals: [t.total, list.length, n, `${Math.min(100, Math.round((n / (days * Math.max(1, props.length))) * 100))} %`, n ? Math.round(r / n) : 0, Math.round(r / (days * Math.max(1, props.length))), sum(list, (b) => b.total)],
      };
    }
    if (report === "channel") {
      const chans = [...new Set(list.map((b) => b.channel))];
      const rows = chans
        .map((ch) => {
          const bs = list.filter((b) => b.channel === ch);
          return [channelLabel(ch, locale), bs.length, sum(bs, (b) => b.nights), sum(bs, (b) => b.total), sum(bs, (b) => b.channelFee), sum(bs, (b) => b.total - b.channelFee)];
        })
        .sort((a, b) => Number(b[3]) - Number(a[3]));
      return {
        cols: [txt(c.channel), txt(c.bookings), txt(c.nights), m$(c.revenue), m$(c.commission), m$(c.net)],
        rows,
        totals: [t.total, list.length, sum(list, (b) => b.nights), sum(list, (b) => b.total), sum(list, (b) => b.channelFee), sum(list, (b) => b.total - b.channelFee)],
      };
    }
    if (report === "month") {
      return {
        cols: [txt(c.month), m$(c.revenue), m$(c.lastYear), txt(c.change), txt(c.occupancy), m$(c.avgPrice)],
        rows: monthlyRevenue
          .filter((m) => m.month >= startOfMonth(from) && m.month < to)
          .map((m) => [d(m.month, MONTH_YEAR), m.revenue, m.lastYear, m.lastYear ? `${Math.round(((m.revenue - m.lastYear) / m.lastYear) * 100)} %` : "–", `${m.occupancy} %`, m.adr]),
      };
    }
    if (report === "bookings") {
      return {
        cols: [txt(c.code), txt(c.guest), txt(c.property), txt(c.channel), txt(c.checkIn), txt(c.checkOut), txt(c.nights), m$(c.accommodation), m$(c.cleaning), m$(c.fees), m$(c.commission), m$(c.totalAmount), m$(c.paid)],
        rows: [...list]
          .sort((a, b) => +a.checkIn - +b.checkIn)
          .map((b) => [b.code, guestFor(b).name, getProperty(b.propertyId).nickname, channelLabel(b.channel, locale), d(b.checkIn, dateFmt[locale].numeric), d(b.checkOut, dateFmt[locale].numeric), b.nights, b.accommodation, b.cleaningFee, b.taxes, b.channelFee, b.total, b.paid]),
        totals: [t.total, "", "", "", "", "", sum(list, (b) => b.nights), sum(list, (b) => b.accommodation), sum(list, (b) => b.cleaningFee), sum(list, (b) => b.taxes), sum(list, (b) => b.channelFee), sum(list, (b) => b.total), sum(list, (b) => b.paid)],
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
      cols: [txt(c.country), txt(c.bookings), txt(c.nights), txt(c.share), m$(c.revenue)],
      rows: [...m.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, v.nights, `${Math.round((v.n / Math.max(1, list.length)) * 100)} %`, v.rev]),
    };
  }, [report, list, props, days, monthlyRevenue, from, to, guestFor, getProperty, locale, t, c]);

  const head = cols.map((col) => col.label);
  const fmt = (j: number, v: string | number) => (typeof v === "number" && cols[j]?.money ? kr(v) : v);
  const title = t.list[report].title;

  return (
    <div>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        translated
        actions={
          <Button variant="primary" onClick={() => download(`${t.file}-${report}-${d(from, "yyyy-MM-dd")}.csv`, toCsv(head, totals ? [...rows, totals] : rows))}>
            <Download className="h-4 w-4" />{t.download}
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <div className="h-fit space-y-4">
        <Card className="p-2">
          {REPORT_IDS.map((id) => (
            <button
              key={id}
              onClick={() => setReport(id)}
              className={clsx("flex w-full items-start gap-3 rounded-xl p-3 text-left cursor-pointer", report === id ? "bg-fjord-50" : "hover:bg-sand-50")}
            >
              <FileSpreadsheet className={clsx("mt-0.5 h-4 w-4 shrink-0", report === id ? "text-fjord-600" : "text-muted")} />
              <span>
                <span className="block text-sm font-medium">{t.list[id].title}</span>
                <span className="block text-xs text-muted">{t.list[id].text}</span>
              </span>
            </button>
          ))}
        </Card>
        <Card className="p-2">
          <Link href="/app/rapporter/aarsrapport" className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-sand-50">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <span className="flex-1">
              <span className="block text-sm font-medium">{t.annualTitle}</span>
              <span className="block text-xs text-muted">{t.annualText}</span>
            </span>
            <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          </Link>
          <Link href="/app/okonomi?fane=besoksbidrag" className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-sand-50">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <span className="flex-1">
              <span className="block text-sm font-medium">{t.levyTitle}</span>
              <span className="block text-xs text-muted">{t.levyText}</span>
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
                  { id: "thisMonth", label: t.periodThisMonth },
                  { id: "lastMonth", label: t.periodLastMonth },
                  { id: "ytd", label: t.periodYtd },
                  { id: "12m", label: t.period12m },
                ]}
              />
              <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="h-9 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none">
                <option value="all">{t.allProperties}</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <span className="ml-auto text-xs text-muted">
                {d(from, dateFmt[locale].dm)} – {d(addDays(to, -1), dateFmt[locale].dm)} · {t.bookingsCount(list.length)}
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
                      <th key={i} className={clsx("py-2 pr-4 font-medium", i > 0 && "text-right")}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-b border-sand-100">
                      {r.map((v, j) => (
                        <td key={j} className={clsx("py-2.5 pr-4", j === 0 ? "font-medium" : "text-right tabular-nums")}>{fmt(j, v)}</td>
                      ))}
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr><td colSpan={head.length} className="py-10 text-center text-muted">{t.empty}</td></tr>
                  )}
                </tbody>
                {totals && rows.length > 0 && (
                  <tfoot>
                    <tr className="font-semibold">
                      {totals.map((v, j) => (
                        <td key={j} className={clsx("py-2.5 pr-4", j > 0 && "text-right tabular-nums")}>{fmt(j, v)}</td>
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
