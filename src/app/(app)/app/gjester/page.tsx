"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Download, Mail, Phone, Search, Star, Users } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, Empty, PageHeader } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { useAppT } from "@/components/app/AppI18n";
import { currencySymbol } from "@/components/app/currency";
import { guestsText } from "@/i18n/messages/app/guests";
import { kr, range } from "@/lib/app/format";
import { useData } from "@/lib/app/store";
import { isAnonymized } from "@/lib/gdpr/export";
import { canHandleGdpr, downloadJson } from "./GuestPrivacy";

function Guests() {
  const { bookings, getProperty, guests, mode, user } = useData();
  const params = useSearchParams();
  const { a, locale } = useAppT();
  const all = guestsText[locale];
  const t = all.list;
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(params.get("g") ?? guests[0]?.id ?? "");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const list = useMemo(
    () => guests.filter((g) => !q || (g.name + g.country + g.email).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.totalSpent - a.totalSpent),
    [q, guests],
  );
  const g = guests.find((x) => x.id === sel) ?? guests[0];
  const history = g ? bookings.filter((b) => b.guestId === g.id) : [];
  const allowed = canHandleGdpr(mode, user.role);

  async function exportAll() {
    setExportError(null);
    setExporting(true);
    setExportError(await downloadJson("/api/gdpr/export", all.privacy));
    setExporting(false);
  }

  const header = (
    <PageHeader
      title={a.nav["/app/gjester"]}
      translated
      actions={
        allowed ? (
          <Button onClick={exportAll} disabled={exporting} title={t.exportTitle}>
            <Download className="h-4 w-4" />
            {exporting ? t.exporting : t.exportAll}
          </Button>
        ) : undefined
      }
    />
  );

  if (!g)
    return (
      <div>
        {header}
        {exportError && <p role="alert" className="mb-4 text-sm text-red-600">{exportError}</p>}
        <Card>
          <Empty icon={<Users className="h-6 w-6" />} title={t.emptyTitle} text={t.emptyText} />
        </Card>
      </div>
    );
  const countries = new Map<string, number>();
  guests.forEach((x) => countries.set(x.flag, (countries.get(x.flag) ?? 0) + 1));

  return (
    <div>
      {header}
      {exportError && <p role="alert" className="mb-4 text-sm text-red-600">{exportError}</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <div className="flex flex-wrap items-center gap-3 border-b border-sand-200 p-4">
            <div className="flex h-9 flex-1 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-sand-300">
              <Search className="h-4 w-4 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} className="w-full bg-transparent text-sm outline-none" />
            </div>
            <div className="flex gap-1 text-lg" title={t.perCountry}>{[...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([f]) => <span key={f}>{f}</span>)}</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-sand-200 text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">{t.thGuest}</th><th className="px-4 py-2.5 font-medium">{t.thCountry}</th><th className="px-4 py-2.5 font-medium">{t.thStays}</th><th className="px-4 py-2.5 font-medium">{t.thTags}</th><th className="px-4 py-2.5 text-right font-medium">{t.thSpent}</th>
              </tr></thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id} onClick={() => setSel(x.id)} className={clsx("cursor-pointer border-b border-sand-100", x.id === g.id ? "bg-fjord-50" : "hover:bg-sand-50")}>
                    <td className="px-4 py-3"><div className="flex items-center gap-3"><Avatar name={x.name} color={x.avatar} size={32} /><div><Link href={`/app/gjester/${x.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">{x.name}</Link><p className="text-xs text-muted">{isAnonymized(x) ? t.anonymized : x.email}</p></div></div></td>
                    <td className="px-4 py-3">{x.flag} {x.country}</td>
                    <td className="px-4 py-3 tabular-nums">{x.stays}</td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{x.tags.map((t) => <Badge key={t} tone="fjord">{t}</Badge>)}</div></td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{kr(x.totalSpent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-4">
              <Avatar name={g.name} color={g.avatar} size={56} />
              <div>
                <Link href={`/app/gjester/${g.id}`} className="font-display text-xl font-semibold hover:underline">{g.name}</Link>
                <p className="text-sm text-muted">{g.flag} {g.country} · {t.languageLine(g.language.toUpperCase())}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-sand-50 p-3"><p className="text-lg font-semibold">{g.stays}</p><p className="text-[11px] text-muted">{t.stays}</p></div>
              <div className="rounded-xl bg-sand-50 p-3"><p className="text-lg font-semibold">{Math.round(g.totalSpent / 1000)}k</p><p className="text-[11px] text-muted">{t.totalIn(currencySymbol())}</p></div>
              <div className="rounded-xl bg-sand-50 p-3"><p className="flex items-center justify-center gap-1 text-lg font-semibold"><Star className="h-4 w-4 fill-sol-400 text-sol-400" />{g.rating}</p><p className="text-[11px] text-muted">{t.hostRating}</p></div>
            </div>
            <Link href={`/app/gjester/${g.id}`} className="mt-3 inline-block text-xs font-medium text-fjord-600 hover:underline">{t.openProfile}</Link>
            <ul className="mt-4 space-y-2 text-sm">
              {g.email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted" />{g.email}</li>}
              {g.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted" />{g.phone}</li>}
            </ul>
          </Card>
          <Card>
            <CardHeader title={t.staysTitle} icon={<Users className="h-4 w-4 text-fjord-500" />} />
            <ul className="px-3 pb-3">
              {history.map((b) => (
                <li key={b.id}>
                  <Link href={`/app/bookinger/${b.id}`} className="flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-sand-50">
                    <ChannelIcon channel={b.channel} size={22} />
                    <span className="flex-1">{getProperty(b.propertyId).nickname}</span>
                    <span className="text-xs text-muted">{range(b.checkIn, b.checkOut)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function GuestsPage() {
  return (
    <Suspense>
      <Guests />
    </Suspense>
  );
}
