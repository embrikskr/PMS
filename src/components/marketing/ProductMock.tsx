import clsx from "clsx";
import { CalendarDays, Home, Inbox, LineChart, Settings, Sparkles, SprayCan } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { ChannelDot } from "./ChannelLogos";

type Ch = "airbnb" | "booking" | "vrbo" | "direct";
const chColor: Record<Ch, string> = {
  airbnb: "bg-[#FF5A5F]/15 text-[#b8323a] ring-[#FF5A5F]/30",
  booking: "bg-[#003A9A]/10 text-[#003A9A] ring-[#003A9A]/25",
  vrbo: "bg-[#245ABC]/10 text-[#245ABC] ring-[#245ABC]/25",
  direct: "bg-fjord-100 text-fjord-800 ring-fjord-300",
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
      <div className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-fjord-950/25 ring-1 ring-fjord-900/10">
        {/* vindu */}
        <div className="flex items-center gap-2 border-b border-fjord-900/5 bg-sand-100 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 rounded-md bg-white px-3 py-0.5 text-[10px] text-muted ring-1 ring-fjord-900/5">app.fjordly.no/kalender</span>
        </div>
        <div className="flex">
          {/* sidemeny */}
          <aside className="hidden w-40 shrink-0 border-r border-fjord-900/5 bg-fjord-950 p-3 text-fjord-100 sm:block">
            <div className="mb-5 flex items-center gap-2">
              <LogoMark tone="light" className="h-6 w-6" />
              <span className="text-sm font-semibold text-white">Fjordly</span>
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
              <div key={n} className={clsx("mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px]", a ? "bg-white/10 text-white" : "text-fjord-200")}>
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {n}
                {b && <span className="ml-auto rounded-full bg-sol-400 px-1.5 text-[9px] font-bold text-fjord-950">{b}</span>}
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
                <div key={s.k} className="rounded-lg bg-sand-100 p-2.5">
                  <p className="text-[9px] text-muted">{s.k}</p>
                  <p className="mt-0.5 text-sm font-semibold text-fjord-900">{s.v}</p>
                  <p className="text-[9px] font-medium text-fjord-500">{s.d}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 overflow-hidden rounded-lg ring-1 ring-fjord-900/5">
              <div className="grid grid-cols-[84px_repeat(13,minmax(0,1fr))] border-b border-fjord-900/5 bg-sand-50 text-[8px] text-muted">
                <div className="px-2 py-1.5 font-medium">Februar</div>
                {days.map((d) => (
                  <div key={d} className={clsx("py-1.5 text-center", d.startsWith("Lø") || d.startsWith("Sø") ? "bg-sol-50" : "")}>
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
      <div className="absolute -bottom-24 -left-4 hidden w-72 rounded-2xl bg-white p-4 shadow-xl shadow-fjord-950/20 ring-1 ring-fjord-900/10 sm:block lg:-left-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-nordlys">
          <Sparkles className="h-4 w-4" aria-hidden /> Los foreslår svar
        </div>
        <p className="mt-2 rounded-xl bg-sand-100 p-2.5 text-xs text-ink">«Kan vi sjekke inn tidligere på fredag?» – J. Weber</p>
        <p className="mt-2 text-xs leading-relaxed text-ink">
          Hei Jonas! Ja, Bjørkelia er klar fra kl. 13. Koden til døra kommer på SMS samme morgen. God tur!
        </p>
        <div className="mt-3 flex gap-2">
          <span className="rounded-lg bg-fjord-800 px-3 py-1 text-[11px] font-medium text-white">Send</span>
          <span className="rounded-full bg-sand-100 px-3 py-1 text-[11px] font-medium text-fjord-800">Rediger</span>
        </div>
      </div>

      {/* flytende varsel */}
      <div className="absolute -top-5 -right-3 hidden items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl shadow-fjord-950/20 ring-1 ring-fjord-900/10 md:flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF5B24] text-xs font-bold text-white">V</span>
        <div>
          <p className="text-xs font-semibold text-fjord-900">Betalt med Vipps</p>
          <p className="text-[11px] text-muted">Familien Berg · 12 400 kr</p>
        </div>
      </div>
    </div>
  );
}
