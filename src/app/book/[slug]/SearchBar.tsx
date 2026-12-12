"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

export function SearchBar({ slug, accent, defaults }: { slug: string; accent: string; defaults: { inn: string; ut: string; gjester: string; sted: string } }) {
  const router = useRouter();
  const [f, setF] = useState(defaults);
  const today = new Date().toISOString().slice(0, 10);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    router.push(`/book/${slug}?${q}`);
  }
  const cls = "h-11 w-full rounded-xl bg-sand-50 px-3 text-sm text-ink outline-none ring-1 ring-sand-200 focus:ring-2";
  return (
    <form onSubmit={submit} className="grid max-w-4xl gap-2 rounded-2xl bg-white p-2 text-ink shadow-xl sm:grid-cols-[1.4fr_1fr_1fr_0.7fr_auto]">
      <label className="block"><span className="sr-only">Hvor</span><input className={cls} placeholder="Hvor vil du?" value={f.sted} onChange={(e) => setF({ ...f, sted: e.target.value })} /></label>
      <label className="block"><span className="sr-only">Innsjekk</span><input type="date" min={today} className={cls} value={f.inn} onChange={(e) => setF({ ...f, inn: e.target.value })} /></label>
      <label className="block"><span className="sr-only">Utsjekk</span><input type="date" min={f.inn || today} className={cls} value={f.ut} onChange={(e) => setF({ ...f, ut: e.target.value })} /></label>
      <label className="block"><span className="sr-only">Gjester</span>
        <select className={cls} value={f.gjester} onChange={(e) => setF({ ...f, gjester: e.target.value })}>
          {Array.from({ length: 16 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} {i ? "gjester" : "gjest"}</option>)}
        </select>
      </label>
      <button className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white" style={{ background: accent }}>
        <Search className="h-4 w-4" /> Søk
      </button>
    </form>
  );
}
