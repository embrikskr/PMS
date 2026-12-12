import { formatMoney } from "@/lib/billing/money";
import { formatRate, type StayQuote } from "@/lib/billing/tax";

export function PriceBreakdown({ quote, compact }: { quote: StayQuote; compact?: boolean }) {
  const c = quote.currency;
  return (
    <div className="text-sm">
      <ul className="space-y-2">
        {quote.lines.map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4">
            <span className="text-ink">
              {l.description}
              {l.kind === "accommodation" && l.quantity > 1 && (
                <span className="text-muted"> · {formatMoney(Math.round(l.gross / l.quantity), c)} per natt</span>
              )}
            </span>
            <span className="tabular-nums text-ink">{formatMoney(l.gross, c)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between border-t border-sand-200 pt-3 text-base font-semibold">
        <span>Totalt</span>
        <span className="tabular-nums">{formatMoney(quote.grossTotal, c, { decimals: true })}</span>
      </div>
      {!compact && (
        <div className="mt-2 space-y-0.5 text-xs text-muted">
          {quote.vatTotal > 0 ? (
            quote.vatByRate
              .filter((r) => r.vat > 0)
              .map((r) => (
                <div key={r.rate} className="flex justify-between">
                  <span>
                    Herav {quote.vatLabel.toLowerCase()} {formatRate(r.rate)} av {formatMoney(r.net, c, { decimals: true })}
                  </span>
                  <span className="tabular-nums">{formatMoney(r.vat, c, { decimals: true })}</span>
                </div>
              ))
          ) : (
            <div>Utleier er ikke mva-registrert. Ingen {quote.vatLabel.toLowerCase()} beregnet.</div>
          )}
          {quote.lodgingTax && (
            <div>
              Besøksbidraget går til {quote.lodgingTax.rule.municipality} kommune og er {formatRate(quote.lodgingTax.rule.rate)} av
              overnattingsprisen ekskl. mva.
            </div>
          )}
          {quote.depositTotal > 0 && <div>Depositum {formatMoney(quote.depositTotal, c)} kommer i tillegg og refunderes etter oppholdet.</div>}
        </div>
      )}
    </div>
  );
}
