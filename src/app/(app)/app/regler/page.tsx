import type { Metadata } from "next";
import { RulesView, type RulesPropertyRow } from "@/components/accounting/RulesView";
import { dayLimitStatus, defaultDayLimit, rentedNightsInYear } from "@/lib/accounting/compliance";
import { findMunicipality, isCalculated, MUNICIPALITY_LEVIES } from "@/lib/accounting/levy-registry";
import { loadAccounting } from "@/lib/accounting/source";
import { rateLabel, ruleForNight, rulesForProperty } from "@/lib/accounting/visitor-levy";
import { getLocale } from "@/i18n/server";
import { rulesText } from "@/i18n/messages/app/rules";

export async function generateMetadata(): Promise<Metadata> {
  return { title: rulesText[await getLocale()].title };
}

/** Registreringsnummer, dagsteller og lokale overnattingsavgifter per eiendom. Ekte data fra datalaget. */
export default async function RulesPage() {
  const data = await loadAccounting();
  const year = Number(data.today.slice(0, 4));
  const nights = rentedNightsInYear(data.bookings, year);
  const ctx = { customRules: data.compliance.customRules };

  const rows: RulesPropertyRow[] = data.properties.map((p) => {
    const rules = rulesForProperty(p, ctx);
    const active = ruleForNight(rules, data.today);
    const upcoming = active ? null : [...rules].filter((r) => r.validFrom > data.today).sort((a, b) => (a.validFrom < b.validFrom ? -1 : 1))[0] ?? null;
    const m = findMunicipality(p.municipalityCode);
    const rule = active ?? upcoming;
    const limit = p.id in data.compliance.dayLimits ? data.compliance.dayLimits[p.id] : defaultDayLimit(p.country);
    return {
      id: p.id,
      name: p.name,
      country: p.country,
      municipality: p.municipality,
      municipalityCode: p.municipalityCode,
      municipalitySuggested: Boolean(p.municipalitySuggested),
      registrationNumber: p.registrationNumber ?? "",
      levy: rule
        ? { state: active ? "active" : "upcoming", name: rule.name, rate: rateLabel(rule), rateKind: rule.kind, rateValue: rule.value, from: rule.validFrom, custom: rule.source === "custom", startConfirmed: rule.source === "custom" || Boolean(m?.startConfirmed) }
        : m && !isCalculated(m)
          ? { state: "pending", name: m.name, rate: rateLabel({ kind: "percent", value: m.rate }), rateKind: "percent", rateValue: m.rate, from: null, custom: false, startConfirmed: false, status: m.status }
          : null,
      day: dayLimitStatus(nights.get(p.id) ?? 0, limit),
    };
  });

  return (
    <RulesView
      mode={data.mode}
      year={year}
      rows={rows}
      registry={MUNICIPALITY_LEVIES}
      customRules={data.compliance.customRules}
      channelCollects={data.compliance.channelCollects}
      currency={data.settings.currency}
      orgVatRegistered={data.settings.vatRegistered}
    />
  );
}
