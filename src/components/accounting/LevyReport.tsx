import { nok2 } from "@/lib/accounting/format";
import { CHANNEL_LABEL } from "@/lib/accounting/labels";
import { LEVY_STATUS_LABEL } from "@/lib/accounting/levy-registry";
import { formatIsoDate, shortDate } from "@/lib/accounting/period";
import { COLLECTOR_LABEL, type LevyMonthReport } from "@/lib/accounting/visitor-levy";
import type { Currency } from "@/lib/billing/money";

/**
 * Månedsrapport for besøksbidrag og lokale overnattingsavgifter: per kommune, fordelt på kanal,
 * med detaljlinje per opphold. Ren visning uten tilstand, så den brukes både i dashboardet og
 * på utskriftssiden.
 */
export function LevyReportTables({ report, currency, details = "collapsed" }: { report: LevyMonthReport; currency: Currency; details?: "collapsed" | "expanded" | false }) {
  const m2 = (n: number) => nok2(n, currency);
  const t = report.totals;
  return (
    <div className="space-y-6">
      {report.rows.map((m) => (
        <section key={m.key} className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
            <h3 className="font-semibold">
              {m.municipality}
              {m.municipalityCode && <span className="ml-1.5 text-xs font-normal text-muted">kommunenr. {m.municipalityCode}</span>}
            </h3>
            <p className="text-xs text-muted">
              {m.ruleName} · {m.rateLabel}
              {m.source === "custom" ? " · egen regel" : m.status ? ` · ${LEVY_STATUS_LABEL[m.status].toLowerCase()}` : ""}
              {!m.startConfirmed && " · startdato ubekreftet"}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">Kanal</th>
                  <th className="px-3 py-2 text-right font-medium">Opphold</th>
                  <th className="px-3 py-2 text-right font-medium">Netter</th>
                  <th className="px-3 py-2 text-right font-medium">Grunnlag ekskl. mva</th>
                  <th className="px-3 py-2 text-right font-medium">Beregnet avgift</th>
                  <th className="px-3 py-2 text-right font-medium">Kanalen ansvarlig</th>
                  <th className="px-5 py-2 text-right font-medium">Du betaler inn</th>
                </tr>
              </thead>
              <tbody>
                {m.channels.map((c) => (
                  <tr key={c.channel} className="border-b border-sand-100">
                    <td className="px-5 py-2.5">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.stays}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.nights}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m2(c.base)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m2(c.amount)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted">{c.channelResponsible ? m2(c.channelResponsible) : "–"}</td>
                    <td className="px-5 py-2.5 text-right font-medium tabular-nums">{c.hostPays ? m2(c.hostPays) : "–"}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="px-5 py-2.5">Sum {m.municipality}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m.stays}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m.nights}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m2(m.base)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m2(m.amount)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m.channelResponsible ? m2(m.channelResponsible) : "–"}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">{m2(m.hostPays)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {m.hostVat > 0 && <p className="px-5 pt-1 text-xs text-muted">Mva på delen du betaler inn: {m2(m.hostVat)} (rapporteres i mva-meldingen).</p>}
          {details === "collapsed" && (
            <details className="px-5 pt-2 text-xs">
              <summary className="cursor-pointer text-fjord-600">Vis {m.lines.length} opphold</summary>
              <LevyLines report={report} rowKey={m.key} currency={currency} />
            </details>
          )}
          {details === "expanded" && (
            <div className="px-5 pt-2">
              <LevyLines report={report} rowKey={m.key} currency={currency} />
            </div>
          )}
        </section>
      ))}
      {report.rows.length > 1 && (
        <div className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-sand-200 px-5 py-3 text-sm">
          <span>Beregnet totalt: <b className="tabular-nums">{m2(t.amount)}</b></span>
          <span>Kanalene ansvarlige: <b className="tabular-nums">{m2(t.channelResponsible)}</b></span>
          <span>Du betaler inn: <b className="tabular-nums">{m2(t.hostPays)}</b></span>
        </div>
      )}
    </div>
  );
}

export function LevyLines({ report, rowKey, currency }: { report: LevyMonthReport; rowKey: string; currency: Currency }) {
  const m = report.rows.find((x) => x.key === rowKey);
  if (!m) return null;
  const m2 = (n: number) => nok2(n, currency);
  return (
    <div className="overflow-x-auto">
      <table className="mt-2 w-full min-w-[640px] text-xs">
        <thead>
          <tr className="border-b border-sand-200 text-left text-muted">
            <th className="py-1.5 pr-3 font-medium">Booking</th>
            <th className="py-1.5 pr-3 font-medium">Eiendom</th>
            <th className="py-1.5 pr-3 font-medium">Kanal</th>
            <th className="py-1.5 pr-3 font-medium">Opphold</th>
            <th className="py-1.5 pr-3 text-right font-medium">Netter</th>
            <th className="py-1.5 pr-3 text-right font-medium">Grunnlag</th>
            <th className="py-1.5 pr-3 text-right font-medium">Avgift</th>
            <th className="py-1.5 font-medium">Ansvarlig</th>
          </tr>
        </thead>
        <tbody>
          {m.lines.map((l, i) => (
            <tr key={`${l.bookingId}-${i}`} className="border-b border-sand-100">
              <td className="py-1.5 pr-3">{l.code}</td>
              <td className="py-1.5 pr-3">
                {l.propertyName}
                {l.ownerName && <span className="text-muted"> · eier {l.ownerName}</span>}
              </td>
              <td className="py-1.5 pr-3">{CHANNEL_LABEL[l.channel] ?? l.channel}</td>
              <td className="py-1.5 pr-3">{shortDate(l.checkIn)} – {shortDate(l.checkOut)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{l.nights}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{m2(l.base)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{m2(l.amount)}</td>
              <td className="py-1.5">{COLLECTOR_LABEL[l.collector]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Det som ikke er beregnet, og hvorfor. */
export function LevyNotes({ report }: { report: LevyMonthReport }) {
  if (!report.notInForce.length && !report.longStays && !report.missingMunicipality.length) return null;
  return (
    <ul className="space-y-1 text-xs text-muted">
      {report.notInForce.map((n) => (
        <li key={n.municipalityCode}>
          {n.municipality}: {n.stays} opphold ({n.nights} netter) er ikke beregnet. {LEVY_STATUS_LABEL[n.status]}
          {n.validFrom ? `, gjelder fra ${formatIsoDate(n.validFrom)}` : n.status === "approved" ? ", startdato ikke kunngjort" : ""}.
        </li>
      ))}
      {report.longStays > 0 && <li>{report.longStays} opphold på 30 netter eller mer er unntatt.</li>}
      {report.missingMunicipality.length > 0 && <li>Mangler kommune: {report.missingMunicipality.map((p) => p.name).join(", ")}. Legg inn kommunenummer under Regler.</li>}
    </ul>
  );
}
