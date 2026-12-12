"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "./ui";
import { createPropertyAction } from "@/app/(app)/app/actions";
import type { PropertyType } from "@/lib/app/types";
import { useAppT } from "./AppI18n";
import { currencySymbol } from "./currency";
import { propertiesText } from "@/i18n/messages/app/properties";

const TYPES: PropertyType[] = ["Hytte", "Leilighet", "Hus", "Rorbu", "Lodge"];

/** Legg til en eiendom: grunninfo og pris. Resten fylles ut på eiendomssiden. */
export function NewPropertyModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const p = propertiesText[useAppT().locale];
  const t = p.newModal;
  const cur = currencySymbol();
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
      return setError(t.errRate);
    }
    let r: Awaited<ReturnType<typeof createPropertyAction>>;
    try {
      // Opprettes som utkast: verten legger inn bilder og detaljer og setter den aktiv selv.
      r = await createPropertyAction({ ...f, name: f.name.trim(), beds: Math.max(1, f.bedrooms), bathrooms: 1, status: "utkast" });
    } catch {
      r = { ok: false, error: t.errNetwork };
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
      <div role="dialog" aria-modal="true" aria-label={p.add} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">{p.add}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={t.close}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-6">
          <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.name}</span><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t.namePh} className={input} /></label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.type}</span>
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as PropertyType })} className={input}>{TYPES.map((x) => <option key={x} value={x}>{p.types[x]}</option>)}</select>
            </label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.city}</span><input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder={t.cityPh} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.region}</span><input value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} placeholder={t.regionPh} className={input} /></label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.bedrooms}</span><input type="number" value={f.bedrooms} onChange={num("bedrooms")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.maxGuests}</span><input type="number" value={f.maxGuests} onChange={num("maxGuests")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.minNights}</span><input type="number" value={f.minNights} onChange={num("minNights")} className={input} /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.rate(cur)}</span><input type="number" min={0} value={f.baseRate || ""} onChange={num("baseRate")} className={input} /></label>
            <label className="block text-sm"><span className="text-xs font-medium text-muted">{t.cleaning(cur)}</span><input type="number" min={0} value={f.cleaningFee || ""} onChange={num("cleaningFee")} placeholder="0" className={input} /></label>
          </div>
          <p className="text-xs text-muted">{t.draftNote}</p>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>{t.cancel}</Button>
            <Button variant="primary" disabled={saving || f.name.trim().length < 2} onClick={save}>{saving ? t.saving : t.submit}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
