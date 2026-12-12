import { CATEGORY_LABEL } from "@/lib/accounting/accounts";
import { nok2 as formatNok2, pctLabel } from "@/lib/accounting/format";
import type { Currency } from "@/lib/billing/money";
import { CHANNEL_LABEL, COMMISSION_BASE_LABEL, STATUS_LABEL } from "@/lib/accounting/labels";
import { formatIsoDate, shortDate } from "@/lib/accounting/period";
import type { Owner, OwnerStatement } from "@/lib/accounting/types";

/** Eieroppgjør som dokument. Brukes i dashboardet, i eierportalen og som utskrift/PDF. */
export function StatementDocument({ statement: st, owner, orgName, orgNumber, currency }: { statement: OwnerStatement; owner: Owner; orgName: string; orgNumber?: string | null; currency?: Currency }) {
  // Uten valuta brukes dashboardets (satt av AppI18n). Eierportal og utskrift sender den eksplisitt.
  const nok2 = (minor: number) => formatNok2(minor, currency);
  const t = st.totals;
  const a = owner.agreement;
  const fees = t.commission + t.commissionVat + t.monthlyFee + t.monthlyFeeVat;
  return (
    <article className="statement-doc rounded-2xl border border-sand-200 bg-white p-6 text-sm sm:p-8 print:rounded-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-sand-200 pb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Eieroppgjør</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-fjord-900">{st.period.label}</h2>
          <p className="mt-1 text-muted">
            {formatIsoDate(st.period.from)} – {formatIsoDate(addDaysLocal(st.period.to, -1))} · {STATUS_LABEL[st.status]}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold">{orgName}</p>
          {orgNumber && <p className="text-xs text-muted">Org.nr. {orgNumber}</p>}
          <p className="mt-3 font-semibold">{owner.name}</p>
          {owner.orgNumber && <p className="text-xs text-muted">Org.nr. {owner.orgNumber}</p>}
          {owner.address && <p className="text-xs text-muted">{owner.address}</p>}
        </div>
      </header>

      <section className="grid gap-6 py-5 sm:grid-cols-[1fr_280px]">
        <dl className="space-y-1.5">
          <Row label={`Leieinntekter (${t.bookings} bookinger, ${t.nights} netter)`} value={nok2(t.revenue)} />
          {t.channelFees > 0 && <Row label="Kanalprovisjon" value={`−${nok2(t.channelFees)}`} />}
          <Row label={`Forvaltningshonorar ${pctLabel(a.commissionPercent)} av ${COMMISSION_BASE_LABEL[a.commissionBase].toLowerCase()}`} value={`−${nok2(t.commission)}`} />
          {t.commissionVat > 0 && <Row label="Mva på honorar" value={`−${nok2(t.commissionVat)}`} />}
          {t.monthlyFee > 0 && <Row label="Fast månedshonorar inkl. mva" value={`−${nok2(t.monthlyFee + t.monthlyFeeVat)}`} />}
          {t.expenses > 0 && <Row label={`Utlegg (${st.expenses.length})`} value={`−${nok2(t.expenses)}`} />}
          <div className="flex justify-between border-t border-sand-200 pt-2 text-base font-semibold">
            <dt>{t.payout >= 0 ? "Til utbetaling" : "Til gode forvalter"}</dt>
            <dd className="tabular-nums">{nok2(Math.abs(t.payout))}</dd>
          </div>
        </dl>
        <div className="rounded-xl bg-fjord-50 p-4">
          <p className="text-xs text-fjord-700">Utbetales</p>
          <p className="mt-1 text-xl font-semibold text-fjord-900 tabular-nums">{nok2(Math.max(0, t.payout))}</p>
          <p className="mt-1 text-xs text-fjord-700">
            {formatIsoDate(st.payoutDate)}
            {owner.bankAccount ? ` til konto ${owner.bankAccount}` : ""}
          </p>
          <p className="mt-3 text-xs text-fjord-700">Honorar og gebyrer: {nok2(fees)}</p>
        </div>
      </section>

      <section className="border-t border-sand-200 pt-5">
        <h3 className="mb-2 font-semibold">Bookinger</h3>
        {st.bookings.length === 0 ? (
          <p className="text-muted">Ingen bookinger i perioden.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr className="border-b border-sand-200 text-left text-muted">
                  <th className="py-2 pr-2 font-medium">Opphold</th>
                  <th className="py-2 pr-2 font-medium">Gjest</th>
                  <th className="py-2 pr-2 font-medium">Kanal</th>
                  <th className="py-2 pr-2 text-right font-medium">Netter</th>
                  <th className="py-2 pr-2 text-right font-medium">Leie</th>
                  <th className="py-2 pr-2 text-right font-medium">Provisjon</th>
                  <th className="py-2 pr-2 text-right font-medium">Honorar</th>
                  <th className="py-2 text-right font-medium">Til eier</th>
                </tr>
              </thead>
              <tbody>
                {st.bookings.map((l) => (
                  <tr key={l.bookingId} className="border-b border-sand-100">
                    <td className="py-2 pr-2">
                      <span className="font-medium">{l.propertyName}</span>
                      <span className="block text-muted">
                        {shortDate(l.checkIn)} – {shortDate(l.checkOut)} · {l.code}
                      </span>
                    </td>
                    <td className="py-2 pr-2">{l.guestName}</td>
                    <td className="py-2 pr-2">{CHANNEL_LABEL[l.channel] ?? l.channel}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{l.nights}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{nok2(l.revenue)}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{l.channelFee ? `−${nok2(l.channelFee)}` : "–"}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">−{nok2(l.commission + l.commissionVat)}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{nok2(l.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {st.expenses.length > 0 && (
        <section className="border-t border-sand-200 pt-5 mt-5">
          <h3 className="mb-2 font-semibold">Utlegg</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-sand-200 text-left text-muted">
                <th className="py-2 pr-2 font-medium">Dato</th>
                <th className="py-2 pr-2 font-medium">Eiendom</th>
                <th className="py-2 pr-2 font-medium">Beskrivelse</th>
                <th className="py-2 pr-2 text-right font-medium">Beløp</th>
                <th className="py-2 pr-2 text-right font-medium">Påslag</th>
                <th className="py-2 text-right font-medium">Sum</th>
              </tr>
            </thead>
            <tbody>
              {st.expenses.map((e) => (
                <tr key={e.expenseId} className="border-b border-sand-100">
                  <td className="py-2 pr-2">{formatIsoDate(e.date)}</td>
                  <td className="py-2 pr-2">{e.propertyName}</td>
                  <td className="py-2 pr-2">
                    {e.description} <span className="text-muted">· {CATEGORY_LABEL[e.category]}</span>
                  </td>
                  <td className="py-2 pr-2 text-right tabular-nums">{nok2(e.amount)}</td>
                  <td className="py-2 pr-2 text-right tabular-nums">{e.markup ? nok2(e.markup) : "–"}</td>
                  <td className="py-2 text-right tabular-nums">{nok2(e.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-6 border-t border-sand-200 pt-4 text-[11px] leading-relaxed text-muted">
        Inntekter tas med {a.recognition === "checkout" ? "når gjesten sjekker ut" : a.recognition === "checkin" ? "når gjesten sjekker inn" : "fordelt per natt"}. Vaskegebyr{" "}
        {a.cleaningFeeTo === "manager" ? "beholdes av forvalter og dekker renhold" : "tilfaller eier"}. Kanalprovisjon {a.channelFeesBorneBy === "owner" ? "trekkes fra eiers inntekt" : "dekkes av forvalter"}.
        {a.expenseMarkupPercent > 0 && ` Utlegg viderefaktureres med ${pctLabel(a.expenseMarkupPercent)} påslag.`} Besøksbidrag og mva som gjesten har betalt er holdt utenfor leieinntektene.
      </footer>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function addDaysLocal(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
