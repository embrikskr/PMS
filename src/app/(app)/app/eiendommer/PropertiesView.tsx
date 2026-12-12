"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, Star, BedDouble, Users, MapPin, LayoutGrid, List } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr, pct } from "@/lib/app/format";
import { addDays } from "date-fns";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { canEditProperties } from "@/lib/data/team";
import { NewPropertyModal } from "@/components/app/NewPropertyModal";
import { OnboardingChecklist } from "./OnboardingChecklist";
import { useAppT } from "@/components/app/AppI18n";
import { propertiesText } from "@/i18n/messages/app/properties";

const STATUS_TONE = { pause: "amber", utkast: "neutral" } as const;

export function PropertiesView({ paymentsReady }: { paymentsReady?: boolean }) {
  const { properties, today, occupancy, revenueBetween, user } = useData();
  const { a, locale } = useAppT();
  const t = propertiesText[locale];
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const canEdit = canEditProperties(user.role);
  const place = (p: { city: string; region: string }) => [p.city, p.region].filter(Boolean).join(", ");
  return (
    <div>
      <PageHeader
        title={a.nav["/app/eiendommer"]}
        translated
        actions={
          <>
            {properties.length > 0 && <Tabs value={view} onChange={setView} tabs={[{ id: "grid", label: <LayoutGrid className="h-3.5 w-3.5" aria-label={t.list.viewGrid} /> }, { id: "list", label: <List className="h-3.5 w-3.5" aria-label={t.list.viewList} /> }]} />}
            {canEdit && <Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />{t.add}</Button>}
          </>
        }
      />
      {adding && <NewPropertyModal onClose={() => setAdding(false)} />}
      <OnboardingChecklist paymentsReady={paymentsReady} onAddProperty={canEdit ? () => setAdding(true) : undefined} className="mb-6" />
      {properties.length === 0 && (
        <Card className="p-10 text-center">
          <p className="font-display text-xl font-semibold">{t.list.emptyTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">{t.list.emptyText}</p>
          {canEdit ? (
            <Button variant="primary" className="mt-5" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />{t.add}</Button>
          ) : (
            <p className="mt-4 text-sm text-muted">{t.list.askAdmin}</p>
          )}
        </Card>
      )}
      {properties.length > 0 && view === "grid" && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {properties.map((p) => {
            const occ = occupancy(today, 30, p.id);
            const badge = p.status === "aktiv" ? null : { tone: STATUS_TONE[p.status], label: t.status[p.status] };
            return (
              <Link key={p.id} href={`/app/eiendommer/${p.id}`} className="group">
                <Card className="overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
                  <div className="relative">
                    <Photo src={img(p.images[0], 700)} alt={p.name} className="h-48 w-full transition duration-500 group-hover:scale-[1.03]" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge className="bg-white/90 ring-0 text-ink backdrop-blur">{t.types[p.type] ?? p.type}</Badge>
                      {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
                    </div>
                    <div className="absolute bottom-3 left-3 flex gap-1">
                      {p.channels.map((c) => <ChannelIcon key={c} channel={c} size={22} />)}
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{p.name}</p>
                        {place(p) && <p className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{place(p)}</p>}
                      </div>
                      {p.reviewCount > 0 && <span className="flex items-center gap-1 text-sm font-medium"><Star className="h-3.5 w-3.5 fill-sol-400 text-sol-400" />{p.rating.toFixed(2)}</span>}
                    </div>
                    <div className="mt-3 flex gap-3 text-xs text-muted">
                      <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{t.list.bedroomsShort(p.bedrooms)}</span>
                      <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t.list.guests(p.maxGuests)}</span>
                      <span className="ml-auto font-medium text-ink">{t.list.from(kr(p.baseRate))}</span>
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-muted"><span>{t.list.occupancyNext30}</span><span className="font-medium text-ink">{pct(occ)}</span></div>
                      <Progress value={occ} color={occ > 75 ? "bg-emerald-500" : occ > 50 ? "bg-fjord-500" : "bg-sol-400"} />
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
      {properties.length > 0 && view === "list" && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-sm">
            <thead><tr className="border-b border-sand-200 text-left text-xs text-muted">
              <th className="px-4 py-2.5 font-medium">{t.list.thProperty}</th><th className="px-4 py-2.5 font-medium">{t.list.thStatus}</th><th className="px-4 py-2.5 font-medium">{t.list.thChannels}</th><th className="px-4 py-2.5 font-medium">{t.list.thOwner}</th><th className="px-4 py-2.5 font-medium">{t.list.thOccupancy}</th><th className="px-4 py-2.5 text-right font-medium">{t.list.thRevenue}</th>
            </tr></thead>
            <tbody>
              {properties.map((p) => (
                <tr key={p.id} className="border-b border-sand-100 hover:bg-sand-50">
                  <td className="px-4 py-3"><Link href={`/app/eiendommer/${p.id}`} className="flex items-center gap-3"><Photo src={img(p.images[0], 160)} alt="" className="h-10 w-14 rounded-lg" /><span><span className="block font-medium">{p.name}</span><span className="text-xs text-muted">{p.city}</span></span></Link></td>
                  <td className="px-4 py-3"><Badge tone={p.status === "aktiv" ? "green" : STATUS_TONE[p.status]}>{t.status[p.status]}</Badge></td>
                  <td className="px-4 py-3"><div className="flex gap-1">{p.channels.map((c) => <ChannelIcon key={c} channel={c} size={20} />)}</div></td>
                  <td className="px-4 py-3 text-muted">{p.owner}</td>
                  <td className="px-4 py-3 w-48"><div className="flex items-center gap-2"><Progress value={occupancy(today, 30, p.id)} /><span className="tabular-nums text-xs">{pct(occupancy(today, 30, p.id))}</span></div></td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">{kr(revenueBetween(today, addDays(today, 30), p.id))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
