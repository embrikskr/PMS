"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, Star, BedDouble, Users, MapPin, LayoutGrid, List } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo, Tabs, Progress } from "@/components/app/ui";
import { ChannelIcon } from "@/components/app/ChannelIcon";
import { kr } from "@/lib/app/format";
import { addDays } from "date-fns";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { NewPropertyModal } from "@/components/app/NewPropertyModal";

export default function Properties() {
  const { properties, today, occupancy, revenueBetween } = useData();
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  return (
    <div>
      <PageHeader
        title="Eiendommer"
        subtitle={properties.length ? `${properties.filter((p) => p.status === "aktiv").length} aktive eiendommer i ${new Set(properties.map((p) => p.country)).size} land` : "Ingen eiendommer ennå"}
        actions={
          <>
            <Tabs value={view} onChange={setView} tabs={[{ id: "grid", label: <LayoutGrid className="h-3.5 w-3.5" /> }, { id: "list", label: <List className="h-3.5 w-3.5" /> }]} />
            <Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Legg til eiendom</Button>
          </>
        }
      />
      {adding && <NewPropertyModal onClose={() => setAdding(false)} />}
      {properties.length === 0 && (
        <Card className="p-10 text-center">
          <p className="font-display text-xl font-semibold">Legg til din første eiendom</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Når eiendommen er lagt inn kan du koble Airbnb og Booking.com, sette priser og ta imot direktebookinger.</p>
          <Button variant="primary" className="mt-5" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Legg til eiendom</Button>
        </Card>
      )}
      {view === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {properties.map((p) => {
            const occ = occupancy(today, 30, p.id);
            return (
              <Link key={p.id} href={`/app/eiendommer/${p.id}`} className="group">
                <Card className="overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
                  <div className="relative">
                    <Photo src={img(p.images[0], 700)} alt={p.name} className="h-48 w-full transition duration-500 group-hover:scale-[1.03]" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge className="bg-white/90 ring-0 text-ink backdrop-blur">{p.type}</Badge>
                    </div>
                    <div className="absolute bottom-3 left-3 flex gap-1">
                      {p.channels.map((c) => <ChannelIcon key={c} channel={c} size={22} />)}
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{p.name}</p>
                        <p className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{p.city}, {p.region}</p>
                      </div>
                      <span className="flex items-center gap-1 text-sm font-medium"><Star className="h-3.5 w-3.5 fill-sol-400 text-sol-400" />{p.rating.toFixed(2)}</span>
                    </div>
                    <div className="mt-3 flex gap-3 text-xs text-muted">
                      <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{p.bedrooms} sov</span>
                      <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.maxGuests} gjester</span>
                      <span className="ml-auto font-medium text-ink">fra {kr(p.baseRate)}</span>
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-muted"><span>Belegg neste 30 d</span><span className="font-medium text-ink">{Math.round(occ)} %</span></div>
                      <Progress value={occ} color={occ > 75 ? "bg-emerald-500" : occ > 50 ? "bg-fjord-500" : "bg-sol-400"} />
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
          <button className="flex min-h-[340px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sand-300 text-muted hover:border-fjord-300 hover:text-fjord-600 cursor-pointer">
            <Plus className="h-6 w-6" />
            <span className="text-sm font-medium">Importer fra Airbnb eller Booking.com</span>
            <span className="text-xs">Bilder, tekst og priser hentes automatisk</span>
          </button>
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-sm">
            <thead><tr className="border-b border-sand-200 text-left text-xs text-muted">
              <th className="px-4 py-2.5 font-medium">Eiendom</th><th className="px-4 py-2.5 font-medium">Kanaler</th><th className="px-4 py-2.5 font-medium">Eier</th><th className="px-4 py-2.5 font-medium">Belegg 30 d</th><th className="px-4 py-2.5 text-right font-medium">Inntekt 30 d</th>
            </tr></thead>
            <tbody>
              {properties.map((p) => (
                <tr key={p.id} className="border-b border-sand-100 hover:bg-sand-50">
                  <td className="px-4 py-3"><Link href={`/app/eiendommer/${p.id}`} className="flex items-center gap-3"><Photo src={img(p.images[0], 160)} alt="" className="h-10 w-14 rounded-lg" /><span><span className="block font-medium">{p.name}</span><span className="text-xs text-muted">{p.city}</span></span></Link></td>
                  <td className="px-4 py-3"><div className="flex gap-1">{p.channels.map((c) => <ChannelIcon key={c} channel={c} size={20} />)}</div></td>
                  <td className="px-4 py-3 text-muted">{p.owner}</td>
                  <td className="px-4 py-3 w-48"><div className="flex items-center gap-2"><Progress value={occupancy(today, 30, p.id)} /><span className="tabular-nums text-xs">{Math.round(occupancy(today, 30, p.id))} %</span></div></td>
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
