"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "./ui";
import { createPropertyAction } from "@/app/(app)/app/actions";
import type { PropertyType } from "@/lib/app/types";

const TYPES: PropertyType[] = ["Hytte", "Leilighet", "Hus", "Rorbu", "Lodge"];

/** Legg til en eiendom: grunninfo og pris. Resten fylles ut på eiendomssiden. */
export function NewPropertyModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  // Pris og vask starter tomme: verten skal sette egne tall, ikke få foreslåtte.
  const [f, setF] = useState({ name: "", type: "Hytte" as PropertyType, city: "", region: "", bedrooms: 2, maxGuests: 4, baseRate: 0, cleaningFee: 0, minNights: 1 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300";
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(0, Number(e.target.value) || 0) });

  async function save() {
    setSaving(true);
    setError(null);
    if (f.baseRate <= 0) {
      setSaving(false);
      return setError("Sett en pris per natt.");
    }
    let r: Awaited<ReturnType<typeof createPropertyAction>>;
    try {
      // Opprettes som utkast: verten legger inn bilder og detaljer og setter den aktiv selv.
      r = await createPropertyAction({ ...f, name: f.name.trim(), beds: Math.max(1, f.bedrooms), bathrooms: 1, status: "utkast" });
    } catch {
      r = { ok: false, error: "Fikk ikke kontakt med serveren. Prøv igjen." };
    }
    setSaving(false);
    if (r.ok) {
      onClose();
      router.push(`/app/eiendommer/${r.data}`);
      router.refresh();
    } else setError(r.error);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-fjord-950/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Legg til eiendom" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">Legg til eiendom</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label="Lukk"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <label className="block text-sm"><span className="text-xs font-medium text-muted">Navn som gjestene ser</span><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="F.eks. Fjellhytta med badstue" className={input} /></label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Type</span>
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as PropertyType })} className={input}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Sted</span><input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="Trysil" className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Region</span><input value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} placeholder="Innlandet" className={input} /></label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Soverom</span><input type="number" value={f.bedrooms} onChange={num("bedrooms")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Maks gjester</span><input type="number" value={f.maxGuests} onChange={num("maxGuests")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Min. netter</span><input type="number" value={f.minNights} onChange={num("minNights")} className={input} /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Pris per natt (kr)</span><input type="number" min={0} value={f.baseRate || ""} onChange={num("baseRate")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">Vask (kr)</span><input type="number" min={0} value={f.cleaningFee || ""} onChange={num("cleaningFee")} placeholder="0" className={input} /></label>
          </div>
          <p className="text-xs text-muted">Eiendommen lagres som utkast. Adresse, bilder og fasiliteter legger du til på eiendomssiden, og så setter du den aktiv.</p>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Avbryt</Button>
            <Button variant="primary" disabled={saving || f.name.trim().length < 2} onClick={save}>{saving ? "Lagrer …" : "Legg til"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
