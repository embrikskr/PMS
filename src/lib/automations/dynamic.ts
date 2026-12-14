/**
 * Variabler som hentes ved sending, fra lås-, ID- og tilleggsmodulene:
 * {{property.door_code}}, {{guest.verification_url}}, {{booking.addon_url}}, og {{property.guidebook_url}}
 * som får gjestens personlige nøkkel (dørkode og Wi-Fi vises da i guiden på innsjekkdagen).
 */
import { features } from "@/lib/features";
import { addonShopLink } from "@/lib/cabin/service";
import { requestVerification, verificationLink } from "@/lib/identity/service";
import { doorCodeText } from "@/lib/locks/message";
import { personalGuideUrl } from "@/lib/guidebook/personal";
import { getLockStore } from "@/lib/locks/store";
import { reportError } from "@/lib/observability";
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
          if (r.text) out[key] = r.text;
          else {
            // Aldri en oppdiktet kode. Har eiendommen ingen smartlås, utelates linjen (""). Har den lås,
            // men koden er ikke klar, blir verdien stående tom (undefined) og meldingen legges som utkast.
            const locks = await getLockStore().listLocks(orgId);
            out[key] = locks.some((l) => !l.propertyId || l.propertyId === b.propertyId) ? undefined : "";
          }
        }
      } else if (key === "guest.verification_url") {
        // ID-sjekk er slått av: lenken blir tom i stedet for å stoppe meldingen.
        if (!features.idCheck) out[key] = "";
        else out[key] = opts.dryRun ? "[lenke til ID-sjekk]" : verificationLink(await requestVerification(orgId, b.id));
      } else if (key === "property.guidebook_url") {
        const base = run.property?.guidebookUrl;
        // Uten publisert guide: la verdien stå tom, så meldingen blir et utkast (som før).
        if (base) out[key] = opts.dryRun ? base : personalGuideUrl(base, orgId, b.id, new Date(`${b.checkOut}T12:00:00Z`));
      } else if (key === "booking.addon_url") {
        out[key] = addonShopLink(orgId, b.id, new Date(`${b.checkOut}T12:00:00Z`));
      }
    } catch (e) {
      await reportError(e, { area: "automations", step: "resolve-variable", variable: key });
    }
  }
  return out;
}

export function withDynamicVariables<S extends AutomationSink>(sink: S, orgId: string): S {
  sink.resolveVariables = (keys, run, opts) => resolveDynamicVariables(orgId, keys, run, opts);
  return sink;
}
