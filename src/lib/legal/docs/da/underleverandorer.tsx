import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc } from "@/lib/legal/LegalDoc";
import { privacyContact } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS, type Subprocessor } from "@/lib/legal/subprocessors";


function Table({ rows }: { rows: Subprocessor[] }) {
  return (
    <div className="overflow-x-auto rounded-lg ring-1 ring-sand-200">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-sand-100 text-xs text-fjord-900">
          <tr>
            <th className="px-3 py-2 font-semibold">Leverandør</th>
            <th className="px-3 py-2 font-semibold">Formål</th>
            <th className="px-3 py-2 font-semibold">Oplysninger</th>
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
                {s.transfer && <p className="mt-1 text-xs text-muted">Overførselsgrundlag: {s.transfer}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Doc() {
  const all = listSubprocessors("da");
  const always = all.filter((s) => s.use === "always");
  const optional = all.filter((s) => s.use === "optional" && s.personalData);
  const noData = all.filter((s) => !s.personalData);
  return (
    <LegalDoc
      locale="da"
      title="Underleverandører"
      print
      intro={
        <p>
          Dette er de leverandører, {company.product} bruger til at levere tjenesten, og som kan behandle personoplysninger på
          vores og kundernes vegne (underdatabehandlere). Listen er en del af <A href="/databehandleravtale">databehandleraftalen</A>.
        </p>
      }
      sections={[
        {
          h: "Bruges for alle kunder",
          body: <Table rows={always} />,
        },
        {
          h: "Bruges kun, når funktionen er slået til",
          body: (
            <>
              <p>Disse leverandører får kun oplysninger, når du har taget den funktion i brug, som de hører til.</p>
              <Table rows={optional} />
            </>
          ),
        },
        ...(noData.length
          ? [
              {
                h: "Uden personoplysninger",
                body: (
                  <>
                    <p>Disse tjenester får ingen personoplysninger. De står her for åbenhedens skyld.</p>
                    <Table rows={noData} />
                  </>
                ),
              },
            ]
          : []),
        {
          h: "Overførsel ud af EU/EØS",
          body: (
            <p>
              Databasen ligger i EU. Nogle leverandører er amerikanske selskaber og kan behandle oplysninger uden for EU/EØS.
              Det gælder blandt andet AI-assistenten: vi lover ikke, at AI-behandlingen sker i EU. Sådanne overførsler bygger på
              EU-Kommissionens standardkontraktbestemmelser (SCC) eller et andet gyldigt overførselsgrundlag efter
              databeskyttelsesforordningens kapitel V.
            </p>
          ),
        },
        {
          h: "Ændringer i listen",
          body: (
            <p>
              Vi giver kunderne besked på e-mail mindst {SUBPROCESSOR_NOTICE_DAYS} dage, før vi tager en ny underleverandør i brug, som
              skal behandle gæstedata, og opdaterer denne side. Har du indvendinger, kan du skrive til{" "}
              <ContactRef locale="da" email={privacyContact()} />. Se databehandleraftalen for, hvad der gælder i så fald.
            </p>
          ),
        },
      ]}
    />
  );
}
