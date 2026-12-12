import { nok } from "@/lib/accounting/format";
import { CHANNEL_LABEL } from "@/lib/accounting/labels";
import type { AnnualReport } from "@/lib/accounting/annual";
import type { Currency } from "@/lib/billing/money";

/** Skatteetatens veiledning om utleie (kontrollert 12.12.2026). */
export const TAX_GUIDE_URL = "https://www.skatteetaten.no/person/skatt/hjelp-til-riktig-skatt/bolig-og-eiendeler/bolig-eiendom-tomt/utleie/";

export const TAX_AUTHORITY_LINK: Record<string, { label: string; url: string }> = {
  NO: { label: "Skatt når du leier ut bolig og eiendom (Skatteetaten)", url: TAX_GUIDE_URL },
  SE: { label: "Skatteverket", url: "https://www.skatteverket.se/" },
  DK: { label: "Udlejning af bolig (skat.dk)", url: "https://skat.dk/borger/bolig-og-ejendomme/udlejning-af-bolig" },
  FI: { label: "Verohallinto (vero.fi)", url: "https://www.vero.fi/" },
};

/** Årsoppsummering som tabeller. Ren visning: brukes i dashboardet og på utskrift. */
export function AnnualReportTables({ report, currency }: { report: AnnualReport; currency: Currency }) {
  const m = (n: number) => nok(n, currency);
  const t = report.totals;
  return (
    <div className="space-y-6">
      {report.owners.length > 1 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-y border-sand-200 text-left text-xs text-muted">
                <th className="px-5 py-2 font-medium">Eier</th>
                <th className="px-3 py-2 text-right font-medium">Eiendommer</th>
                <th className="px-3 py-2 text-right font-medium">Utleiedøgn</th>
                <th className="px-3 py-2 text-right font-medium">Leieinntekt</th>
                <th className="px-3 py-2 text-right font-medium">Vaskegebyr</th>
                <th className="px-3 py-2 text-right font-medium">Plattformgebyr</th>
                <th className="px-3 py-2 text-right font-medium">Rengjøring</th>
                <th className="px-5 py-2 text-right font-medium">Andre kostnader</th>
              </tr>
            </thead>
            <tbody>
              {report.owners.map((o) => (
                <tr key={o.ownerId ?? "own"} className="border-b border-sand-100">
                  <td className="px-5 py-2.5 font-medium">{o.ownerName}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{o.properties}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{o.nights}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m(o.rent)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m(o.cleaningFees)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m(o.channelFees)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{m(o.cleaningCosts)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">{m(o.otherCosts)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-y border-sand-200 text-left text-xs text-muted">
              <th className="px-5 py-2 font-medium">Eiendom og kanal</th>
              <th className="px-3 py-2 text-right font-medium">Opphold</th>
              <th className="px-3 py-2 text-right font-medium">Utleiedøgn</th>
              <th className="px-3 py-2 text-right font-medium">Leieinntekt</th>
              <th className="px-3 py-2 text-right font-medium">Vaskegebyr fra gjest</th>
              <th className="px-3 py-2 text-right font-medium">Plattformgebyr</th>
              <th className="px-3 py-2 text-right font-medium">Rengjøringskostnad</th>
              <th className="px-5 py-2 text-right font-medium">Andre kostnader</th>
            </tr>
          </thead>
          {report.rows.map((p) => (
            <tbody key={p.propertyId} className="break-inside-avoid">
              <tr className="border-b border-sand-100 font-medium">
                <td className="px-5 py-2.5">
                  {p.name}
                  {p.ownerName && <span className="ml-1.5 text-xs font-normal text-muted">{p.ownerName}</span>}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{p.bookings}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{p.nights}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m(p.rent)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m(p.cleaningFees)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m(p.channelFees)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m(p.cleaningCosts)}</td>
                <td className="px-5 py-2.5 text-right tabular-nums">{m(p.otherCosts)}</td>
              </tr>
              {p.channels.map((c) => (
                <tr key={c.channel} className="border-b border-sand-100 text-xs text-muted">
                  <td className="py-1.5 pl-9 pr-5">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{c.bookings}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{c.nights}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{m(c.rent)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{m(c.cleaningFees)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{m(c.channelFees)}</td>
                  <td />
                  <td />
                </tr>
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr className="font-semibold">
              <td className="px-5 py-3">Totalt</td>
              <td className="px-3 py-3 text-right tabular-nums">{t.bookings}</td>
              <td className="px-3 py-3 text-right tabular-nums">{t.nights}</td>
              <td className="px-3 py-3 text-right tabular-nums">{m(t.rent)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{m(t.cleaningFees)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{m(t.channelFees)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{m(t.cleaningCosts)}</td>
              <td className="px-5 py-3 text-right tabular-nums">{m(t.otherCosts)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {report.unassignedCosts > 0 && <p className="px-5 text-xs text-muted">I tillegg kommer {m(report.unassignedCosts)} i kostnader som ikke er ført på en eiendom.</p>}
    </div>
  );
}

/** Nøktern hjelpetekst: hva tallene er, og hvor reglene står. Ingen skatteråd. */
export function AnnualReportHelp({ country }: { country: string }) {
  const link = TAX_AUTHORITY_LINK[country] ?? TAX_AUTHORITY_LINK.NO;
  return (
    <div className="space-y-1.5 text-xs text-muted">
      <p>Oppsummeringen viser hva som er registrert her: leieinntekt per kanal, gebyrer plattformene har trukket, vaskegebyr gjestene har betalt, kostnader du har ført, og antall utleiedøgn. Opphold over nyttår er fordelt per natt. Beløp er slik gjesten betalte dem.</p>
      <p>Vi regner ikke ut skatt og gir ikke skatteråd. Hvordan utleien skal føres i skattemeldingen avhenger blant annet av om du bruker boligen selv og hvor lenge du leier ut. Kontroller tallene mot årsoppgavene fra plattformene.</p>
      <p>
        Regler og veiledning:{" "}
        <a href={link.url} target="_blank" rel="noreferrer" className="text-fjord-600 hover:underline">{link.label}</a>
      </p>
    </div>
  );
}
