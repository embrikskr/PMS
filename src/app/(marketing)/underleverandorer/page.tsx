import type { Metadata } from "next";
import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc } from "@/lib/legal/LegalDoc";
import { privacyContact } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS, type Subprocessor } from "@/lib/legal/subprocessors";

export const metadata: Metadata = { title: "Underleverandører" };

function Table({ rows }: { rows: Subprocessor[] }) {
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-sand-200">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-sand-100 text-xs text-fjord-900">
          <tr>
            <th className="px-3 py-2 font-semibold">Leverandør</th>
            <th className="px-3 py-2 font-semibold">Formål</th>
            <th className="px-3 py-2 font-semibold">Opplysninger</th>
            <th className="px-3 py-2 font-semibold">Sted</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="border-t border-sand-200 align-top">
              <td className="px-3 py-3">
                <p className="font-medium text-fjord-900">{s.name}</p>
                <p className="mt-0.5 text-xs text-muted">{s.entity}</p>
                {s.condition && <p className="mt-1 text-xs font-medium text-sol-600">{s.condition}</p>}
              </td>
              <td className="px-3 py-3">{s.purpose}</td>
              <td className="px-3 py-3">{s.data}</td>
              <td className="px-3 py-3">
                {s.location}
                {s.transfer && <p className="mt-1 text-xs text-muted">Overføringsgrunnlag: {s.transfer}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Page() {
  const all = listSubprocessors();
  const always = all.filter((s) => s.use === "always");
  const optional = all.filter((s) => s.use === "optional" && s.personalData);
  const noData = all.filter((s) => !s.personalData);
  return (
    <LegalDoc
      title="Underleverandører"
      print
      intro={
        <p>
          Dette er leverandørene {company.product} bruker for å levere tjenesten, og som kan behandle personopplysninger på
          våre og kundenes vegne. Listen er en del av <A href="/databehandleravtale">databehandleravtalen</A>.
        </p>
      }
      sections={[
        {
          h: "Brukes for alle kunder",
          body: <Table rows={always} />,
        },
        {
          h: "Brukes bare når funksjonen er slått på",
          body: (
            <>
              <p>Disse leverandørene får bare opplysninger når du har tatt i bruk funksjonen de hører til.</p>
              <Table rows={optional} />
            </>
          ),
        },
        ...(noData.length
          ? [
              {
                h: "Uten personopplysninger",
                body: (
                  <>
                    <p>Disse tjenestene får ingen personopplysninger. De står her for åpenhetens skyld.</p>
                    <Table rows={noData} />
                  </>
                ),
              },
            ]
          : []),
        {
          h: "Overføring ut av EU/EØS",
          body: (
            <p>
              Databasen ligger i EU. Noen leverandører er amerikanske selskaper og kan behandle opplysninger utenfor EU/EØS.
              Det gjelder blant annet AI-assistenten: vi lover ikke at AI-behandling skjer i EU. Slike overføringer bygger på
              EUs standard personvernbestemmelser (SCC) eller annet gyldig overføringsgrunnlag etter personvernforordningen
              kapittel V.
            </p>
          ),
        },
        {
          h: "Endringer i listen",
          body: (
            <p>
              Vi varsler kundene på e-post minst {SUBPROCESSOR_NOTICE_DAYS} dager før vi tar i bruk en ny underleverandør som
              skal behandle gjestedata, og oppdaterer denne siden. Har du innvendinger, kan du skrive til{" "}
              <ContactRef email={privacyContact()} />. Se databehandleravtalen for hva som gjelder da.
            </p>
          ),
        },
      ]}
    />
  );
}
