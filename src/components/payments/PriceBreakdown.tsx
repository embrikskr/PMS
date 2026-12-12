import type { StayQuote } from "@/lib/billing/tax";
import type { GuestLang } from "@/lib/guest-lang";
import { formatGuestMoney, formatGuestRate, lineLabel, payT } from "@/lib/payments/i18n";

/** Prislinjer med mva og besøksbidrag. `lang` er gjestens språk (norsk for verten). */
export function PriceBreakdown({ quote, compact, lang = "nb" }: { quote: StayQuote; compact?: boolean; lang?: GuestLang }) {
  const c = quote.currency;
  const t = payT(lang);
  const m = (v: number, decimals?: boolean) => formatGuestMoney(v, c, lang, decimals === undefined ? undefined : { decimals });
  const municipality = quote.lodgingTax?.rule.municipality ?? null;
  return (
    <div className="text-sm">
      <ul className="space-y-2">
        {quote.lines.map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4">
            <span className="text-ink">
              {lineLabel(l, lang, municipality)}
              {l.kind === "accommodation" && l.quantity > 1 && (
                <span className="text-muted"> · {m(Math.round(l.gross / l.quantity))} {t.perNight}</span>
              )}
            </span>
            <span className="tabular-nums text-ink">{m(l.gross)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between border-t border-sand-200 pt-3 text-base font-semibold">
        <span>{t.total}</span>
        <span className="tabular-nums">{m(quote.grossTotal, true)}</span>
      </div>
      {!compact && (
        <div className="mt-2 space-y-0.5 text-xs text-muted">
          {quote.vatTotal > 0 ? (
            quote.vatByRate
              .filter((r) => r.vat > 0)
              .map((r) => (
                <div key={r.rate} className="flex justify-between gap-4">
                  <span>{t.vatOf(quote.vatLabel, formatGuestRate(r.rate, lang), m(r.net, true))}</span>
                  <span className="tabular-nums">{m(r.vat, true)}</span>
                </div>
              ))
          ) : (
            <div>{t.noVat}</div>
          )}
          {quote.lodgingTax && <div>{t.lodgingTaxInfo(quote.lodgingTax.rule.municipality, formatGuestRate(quote.lodgingTax.rule.rate, lang))}</div>}
        </div>
      )}
    </div>
  );
}
