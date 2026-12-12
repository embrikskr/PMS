/**
 * Variabler som hentes ved sending, fra lås-, ID- og tilleggsmodulene:
 * {{property.door_code}}, {{guest.verification_url}}, {{booking.addon_url}}.
 */
import { features } from "@/lib/features";
import { addonShopLink } from "@/lib/cabin/service";
import { requestVerification, verificationLink } from "@/lib/identity/service";
import { doorCodeText } from "@/lib/locks/message";
import type { AutomationSink } from "./engine";
import type { PlannedRun } from "./types";

const SCANDI = new Set(["nb", "nn", "no", "sv", "da"]);

export async function resolveDynamicVariables(orgId: string, keys: string[], run: PlannedRun, opts: { dryRun: boolean }): Promise<Record<string, string | undefined>> {
  const b = run.booking;
  if (!b) return {};
  const out: Record<string, string | undefined> = {};
  for (const key of keys) {
    try {
      if (key === "property.door_code") {
        if (opts.dryRun) out[key] = "[dørkode settes inn ved sending]";
        else {
          const r = await doorCodeText(orgId, b.id, { markSent: true, language: SCANDI.has(run.guest?.language ?? "nb") ? "nb" : "en" });
          out[key] = r.text || undefined; // tom = ingen kode ennå → meldingen blir utkast
        }
      } else if (key === "guest.verification_url") {
        // ID-sjekk er slått av: lenken blir tom i stedet for å stoppe meldingen.
        if (!features.idCheck) out[key] = "";
        else out[key] = opts.dryRun ? "[lenke til ID-sjekk]" : verificationLink(await requestVerification(orgId, b.id));
      } else if (key === "booking.addon_url") {
        out[key] = addonShopLink(orgId, b.id, new Date(`${b.checkOut}T12:00:00Z`));
      }
    } catch (e) {
      console.error(`[automations] kunne ikke hente ${key}`, e);
    }
  }
  return out;
}

export function withDynamicVariables<S extends AutomationSink>(sink: S, orgId: string): S {
  sink.resolveVariables = (keys, run, opts) => resolveDynamicVariables(orgId, keys, run, opts);
  return sink;
}
