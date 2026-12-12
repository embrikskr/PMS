import type { Locale } from "@/i18n/config";
import { channelLabel, financeText, type FinanceText } from "@/i18n/messages/app/finance";
import { currentLocale, dateLabel, nok2, numLabel, shortDateLabel } from "@/lib/accounting/format";
import type { LevyKind, LevyMonthReport } from "@/lib/accounting/visitor-levy";
import type { Currency } from "@/lib/billing/money";

/** Satsen på leserens språk. Eldre rader uten tall faller tilbake til den norske teksten. */
function rateText(t: FinanceText, locale: Locale, row: { rateLabel: string; rate?: { kind: LevyKind; value: number } }): string {
  if (!row.rate) return row.rateLabel;
  return t.report.rate(row.rate.kind, numLabel(row.rate.kind === "percent" ? row.rate.value * 100 : row.rate.value / 100, 2, locale));
}

/**
 * Månedsrapport for besøksbidrag og lokale overnattingsavgifter: per kommune, fordelt på kanal,
 * med detaljlinje per opphold. Ren visning uten tilstand, så den brukes både i dashboardet og
 * på utskriftssiden.
 */
export function LevyReportTables({ report, currency, details = "collapsed", locale = currentLocale() }: { report: LevyMonthReport; currency: Currency; details?: "collapsed" | "expanded" | false; locale?: Locale }) {
  const m2 = (n: number) => nok2(n, currency, locale);
  const t = report.totals;
  const tx = financeText[locale];
  const r = tx.report;
  return (
    <div className="space-y-6">
      {report.rows.map((m) => (
        <section key={m.key} className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
            <h3 className="font-semibold">
              {m.municipality}
              {m.municipalityCode && <span className="ml-1.5 text-xs font-normal text-muted">{r.munNo(m.municipalityCode)}</span>}
            </h3>
            <p className="text-xs text-muted">
              {m.ruleName} · {rateText(tx, locale, m)}
              {m.source === "custom" ? ` · ${r.customRule}` : m.status ? ` · ${tx.labels.levyStatus[m.status].toLowerCase()}` : ""}
              {!m.startConfirmed && ` · ${r.startUnconfirmed}`}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-sand-200 text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">{r.channel}</th>
                  <th className="px-3 py-2 text-right font-medium">{r.stays}</th>
                  <th className="px-3 py-2 text-right font-medium">{r.nights}</th>
                  <th className="px-3 py-2 text-right font-medium">{r.baseExVat}</th>
                  <th className="px-3 py-2 text-right font-medium">{r.calculated}</th>
                  <th className="px-3 py-2 text-right font-medium">{r.channelResponsible}</th>
                  <th className="px-5 py-2 text-right font-medium">{r.youPay}</th>
                </tr>
              </thead>
              <tbody>
                {m.channels.map((c) => (
                  <tr key={c.channel} className="border-b border-sand-100">
                    <td className="px-5 py-2.5">{channelLabel(tx, c.channel)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.stays}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.nights}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m2(c.base)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m2(c.amount)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted">{c.channelResponsible ? m2(c.channelResponsible) : "–"}</td>
                    <td className="px-5 py-2.5 text-right font-medium tabular-nums">{c.hostPays ? m2(c.hostPays) : "–"}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="px-5 py-2.5">{r.sumFor(m.municipality)}</td>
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
          {m.hostVat > 0 && <p className="px-5 pt-1 text-xs text-muted">{r.hostVat(m2(m.hostVat))}</p>}
          {details === "collapsed" && (
            <details className="px-5 pt-2 text-xs">
              <summary className="cursor-pointer text-fjord-600">{r.showStays(m.lines.length)}</summary>
              <LevyLines report={report} rowKey={m.key} currency={currency} locale={locale} />
            </details>
          )}
          {details === "expanded" && (
            <div className="px-5 pt-2">
              <LevyLines report={report} rowKey={m.key} currency={currency} locale={locale} />
            </div>
          )}
        </section>
      ))}
      {report.rows.length > 1 && (
        <div className="flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-sand-200 px-5 py-3 text-sm">
          <span>{r.totalCalculated} <b className="tabular-nums">{m2(t.amount)}</b></span>
          <span>{r.channelsResponsible} <b className="tabular-nums">{m2(t.channelResponsible)}</b></span>
          <span>{r.youPayColon} <b className="tabular-nums">{m2(t.hostPays)}</b></span>
        </div>
      )}
    </div>
  );
}

export function LevyLines({ report, rowKey, currency, locale = currentLocale() }: { report: LevyMonthReport; rowKey: string; currency: Currency; locale?: Locale }) {
  const m = report.rows.find((x) => x.key === rowKey);
  if (!m) return null;
  const m2 = (n: number) => nok2(n, currency, locale);
  const tx = financeText[locale];
  const r = tx.report;
  return (
    <div className="overflow-x-auto">
      <table className="mt-2 w-full min-w-[640px] text-xs">
        <thead>
          <tr className="border-b border-sand-200 text-left text-muted">
            <th className="py-1.5 pr-3 font-medium">{r.booking}</th>
            <th className="py-1.5 pr-3 font-medium">{r.property}</th>
            <th className="py-1.5 pr-3 font-medium">{r.channel}</th>
            <th className="py-1.5 pr-3 font-medium">{r.stay}</th>
            <th className="py-1.5 pr-3 text-right font-medium">{r.nights}</th>
            <th className="py-1.5 pr-3 text-right font-medium">{r.base}</th>
            <th className="py-1.5 pr-3 text-right font-medium">{r.levy}</th>
            <th className="py-1.5 font-medium">{r.responsible}</th>
          </tr>
        </thead>
        <tbody>
          {m.lines.map((l, i) => (
            <tr key={`${l.bookingId}-${i}`} className="border-b border-sand-100">
              <td className="py-1.5 pr-3">{l.code}</td>
              <td className="py-1.5 pr-3">
                {l.propertyName}
                {l.ownerName && <span className="text-muted"> · {r.ownerSuffix(l.ownerName)}</span>}
              </td>
              <td className="py-1.5 pr-3">{channelLabel(tx, l.channel)}</td>
              <td className="py-1.5 pr-3">{shortDateLabel(l.checkIn, locale)} – {shortDateLabel(l.checkOut, locale)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{l.nights}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{m2(l.base)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{m2(l.amount)}</td>
              <td className="py-1.5">{tx.labels.collector[l.collector]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Det som ikke er beregnet, og hvorfor. */
export function LevyNotes({ report, locale = currentLocale() }: { report: LevyMonthReport; locale?: Locale }) {
  if (!report.notInForce.length && !report.longStays && !report.missingMunicipality.length) return null;
  const tx = financeText[locale];
  const r = tx.report;
  return (
    <ul className="space-y-1 text-xs text-muted">
      {report.notInForce.map((n) => (
        <li key={n.municipalityCode}>{r.notInForce(n.municipality, n.stays, n.nights, tx.labels.levyStatus[n.status], n.validFrom ? dateLabel(n.validFrom, locale) : null, n.status === "approved")}</li>
      ))}
      {report.longStays > 0 && <li>{r.longStays(report.longStays)}</li>}
      {report.missingMunicipality.length > 0 && <li>{r.missingMunicipality(report.missingMunicipality.map((p) => p.name).join(", "))}</li>}
    </ul>
  );
}
