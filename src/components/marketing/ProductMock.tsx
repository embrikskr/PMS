import clsx from "clsx";
import { CalendarDays, Home, Inbox, LineChart, Settings, Sparkles, SprayCan } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { BRAND } from "@/lib/brand";
import { ChannelDot } from "./ChannelLogos";

type Ch = "airbnb" | "booking" | "vrbo" | "direct";
const chColor: Record<Ch, string> = {
  airbnb: "bg-[#FF5A5F]/15 text-[#b8323a] ring-[#FF5A5F]/30",
  booking: "bg-[#003A9A]/10 text-[#003A9A] ring-[#003A9A]/25",
  vrbo: "bg-[#245ABC]/10 text-[#245ABC] ring-[#245ABC]/25",
  direct: "bg-sol-50 text-sol-600 ring-sol-200",
};

const units: { name: string; place: string; stays: { start: number; len: number; guest: string; ch: Ch }[] }[] = [
  { name: "Bjørkelia", place: "Hemsedal", stays: [{ start: 0, len: 3, guest: "Lena M.", ch: "airbnb" }, { start: 4, len: 5, guest: "Familien Berg", ch: "direct" }, { start: 10, len: 3, guest: "J. Weber", ch: "booking" }] },
  { name: "Sjøbua", place: "Lofoten", stays: [{ start: 1, len: 4, guest: "S. Laurent", ch: "booking" }, { start: 6, len: 2, guest: "Ola N.", ch: "vrbo" }, { start: 9, len: 4, guest: "Kim T.", ch: "airbnb" }] },
  { name: "Løkka 3B", place: "Oslo", stays: [{ start: 0, len: 2, guest: "A. Rossi", ch: "airbnb" }, { start: 2, len: 2, guest: "M. Kowalski", ch: "booking" }, { start: 5, len: 3, guest: "Emma L.", ch: "airbnb" }, { start: 9, len: 2, guest: "Erik S.", ch: "direct" }] },
  { name: "Fjelltoppen", place: "Trysil", stays: [{ start: 2, len: 6, guest: "Vinterferie: Hansen", ch: "vrbo" }, { start: 11, len: 2, guest: "P. Nilsson", ch: "booking" }] },
];

const days = ["Ma 15", "Ti 16", "On 17", "To 18", "Fr 19", "Lø 20", "Sø 21", "Ma 22", "Ti 23", "On 24", "To 25", "Fr 26", "Lø 27"];

export function ProductMock({ className }: { className?: string }) {
  return (
    <div className={clsx("relative", className)}>
      <div className="overflow-hidden rounded-lg bg-white shadow-[0_30px_80px_-30px_rgb(12_15_13/0.45)] ring-1 ring-fjord-900/10">
        {/* vindu */}
        <div className="flex items-center justify-between border-b border-fjord-900/[0.07] bg-sand-50 px-4 py-2">
          <span className="font-mono text-[10px] text-fjord-400">{BRAND.appHost}/kalender</span>
          <span className="font-mono text-[10px] text-fjord-400">Uke 7–8</span>
        </div>
        <div className="flex">
          {/* sidemeny */}
          <aside className="hidden w-40 shrink-0 border-r border-fjord-900/[0.07] bg-sand-50 p-3 sm:block">
            <div className="mb-5 flex items-center gap-2">
              <LogoMark className="h-5 w-5" />
              <span className="font-display text-sm font-semibold tracking-[-0.02em] text-fjord-900">{BRAND.name}</span>
            </div>
            {[
              { i: Home, n: "Oversikt" },
              { i: CalendarDays, n: "Kalender", a: true },
              { i: Inbox, n: "Innboks", b: 3 },
              { i: SprayCan, n: "Renhold" },
              { i: LineChart, n: "Rapporter" },
              { i: Sparkles, n: "Los AI" },
              { i: Settings, n: "Innstillinger" },
            ].map(({ i: Icon, n, a, b }) => (
              <div key={n} className={clsx("mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px]", a ? "bg-white text-fjord-900 ring-1 ring-fjord-900/[0.07]" : "text-fjord-500")}>
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {n}
                {b && <span className="ml-auto rounded-full bg-sol-500 px-1.5 text-[9px] font-bold text-white">{b}</span>}
              </div>
            ))}
          </aside>
          {/* innhold */}
          <div className="min-w-0 flex-1 p-4">
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { k: "Belegg, februar", v: "87 %", d: "+12 pp" },
                { k: "Inntekt hittil", v: "214 380 kr", d: "+18 %" },
                { k: "Snittpris (ADR)", v: "2 140 kr", d: "+6 %" },
              ].map((s) => (
                <div key={s.k} className="rounded-md border border-fjord-900/[0.07] p-2.5">
                  <p className="text-[9px] text-muted">{s.k}</p>
                  <p className="mt-0.5 font-display text-sm font-semibold tracking-[-0.02em] text-fjord-900">{s.v}</p>
                  <p className="font-mono text-[9px] text-[#2f7d4f]">{s.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-fjord-900/5">
              <div className="grid grid-cols-[84px_repeat(13,minmax(0,1fr))] border-b border-fjord-900/5 bg-sand-50 text-[8px] text-muted">
                <div className="px-2 py-1.5 font-medium">Februar</div>
                {days.map((d) => (
                  <div key={d} className={clsx("py-1.5 text-center", d.startsWith("Lø") || d.startsWith("Sø") ? "bg-fjord-900/[0.03]" : "")}>
                    {d}
                  </div>
                ))}
              </div>
              {units.map((u) => (
                <div key={u.name} className="relative grid grid-cols-[84px_repeat(13,minmax(0,1fr))] border-b border-fjord-900/5 last:border-0">
                  <div className="px-2 py-2">
                    <p className="truncate text-[10px] font-semibold text-fjord-900">{u.name}</p>
                    <p className="text-[8px] text-muted">{u.place}</p>
                  </div>
                  {days.map((d) => (
                    <div key={d} className="border-l border-fjord-900/[0.04]" />
                  ))}
                  <div className="pointer-events-none absolute inset-y-0 right-0 left-[84px] grid grid-cols-13 items-center">
                    {u.stays.map((s) => (
                      <div
                        key={s.guest}
                        style={{ gridColumn: `${s.start + 1} / span ${s.len}` }}
                        className={clsx("mx-0.5 flex h-6 items-center gap-1 truncate rounded-md px-1 text-[8.5px] font-medium ring-1", chColor[s.ch])}
                      >
                        <ChannelDot channel={s.ch} className="!h-3.5 !w-3.5" />
                        <span className="truncate">{s.guest}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* flytende Los-kort */}
      <div className="absolute -bottom-20 -left-4 hidden w-72 rounded-lg bg-white p-4 shadow-[0_20px_50px_-20px_rgb(12_15_13/0.35)] ring-1 ring-fjord-900/10 sm:block lg:-left-10">
        <div className="flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.06em] text-fjord-500 uppercase">
          <Sparkles className="h-4 w-4" aria-hidden /> Los foreslår svar
        </div>
        <p className="mt-3 rounded-md bg-sand-100 p-2.5 text-xs text-ink">«Kan vi sjekke inn tidligere på fredag?» – J. Weber</p>
        <p className="mt-2 text-xs leading-relaxed text-ink">
          Hei Jonas! Ja, Bjørkelia er klar fra kl. 13. Koden til døra kommer på SMS samme morgen. God tur!
        </p>
        <div className="mt-3 flex gap-2">
          <span className="rounded bg-fjord-900 px-3 py-1 text-[11px] font-medium text-white">Send</span>
          <span className="rounded border border-fjord-900/10 px-3 py-1 text-[11px] font-medium text-fjord-800">Rediger</span>
        </div>
      </div>

      {/* flytende varsel */}
      <div className="absolute -top-5 -right-3 hidden items-center gap-3 rounded-lg bg-white px-4 py-3 shadow-[0_20px_50px_-20px_rgb(12_15_13/0.35)] ring-1 ring-fjord-900/10 md:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#FF5B24] text-xs font-bold text-white">V</span>
        <div>
          <p className="text-xs font-semibold text-fjord-900">Betalt med Vipps</p>
          <p className="text-[11px] text-muted">Familien Berg · 12 400 kr</p>
        </div>
      </div>
    </div>
  );
}
