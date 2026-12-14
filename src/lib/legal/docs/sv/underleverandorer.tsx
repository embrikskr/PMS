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
            <th className="px-3 py-2 font-semibold">Leverantör</th>
            <th className="px-3 py-2 font-semibold">Ändamål</th>
            <th className="px-3 py-2 font-semibold">Uppgifter</th>
            <th className="px-3 py-2 font-semibold">Plats</th>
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
                {s.transfer && <p className="mt-1 text-xs text-muted">Överföringsgrund: {s.transfer}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Doc() {
  const all = listSubprocessors("sv");
  const always = all.filter((s) => s.use === "always");
  const optional = all.filter((s) => s.use === "optional" && s.personalData);
  const noData = all.filter((s) => !s.personalData);
  return (
    <LegalDoc
      locale="sv"
      title="Underleverantörer"
      print
      intro={
        <p>
          Det här är de leverantörer som {company.product} använder för att leverera tjänsten och som kan behandla personuppgifter för
          vår och kundernas räkning. Förteckningen är en del av <A href="/databehandleravtale">personuppgiftsbiträdesavtalet</A>.
        </p>
      }
      sections={[
        {
          h: "Används för alla kunder",
          body: <Table rows={always} />,
        },
        {
          h: "Används bara när funktionen är aktiverad",
          body: (
            <>
              <p>De här leverantörerna får bara uppgifter när du har börjat använda den funktion de hör till.</p>
              <Table rows={optional} />
            </>
          ),
        },
        ...(noData.length
          ? [
              {
                h: "Utan personuppgifter",
                body: (
                  <>
                    <p>De här tjänsterna får inga personuppgifter. De står här för öppenhetens skull.</p>
                    <Table rows={noData} />
                  </>
                ),
              },
            ]
          : []),
        {
          h: "Överföring utanför EU/EES",
          body: (
            <p>
              Databasen finns i EU. Vissa leverantörer är amerikanska bolag och kan behandla uppgifter utanför EU/EES.
              Det gäller bland annat AI-assistenten: vi lovar inte att AI-behandlingen sker i EU. Sådana överföringar grundar sig på
              EU:s standardavtalsklausuler (SCC) eller en annan giltig överföringsgrund enligt dataskyddsförordningen
              kapitel V.
            </p>
          ),
        },
        {
          h: "Ändringar i förteckningen",
          body: (
            <p>
              Vi meddelar kunderna via e-post minst {SUBPROCESSOR_NOTICE_DAYS} dagar innan vi börjar använda en ny underleverantör som
              ska behandla gästdata, och uppdaterar den här sidan. Har du invändningar kan du skriva till{" "}
              <ContactRef locale="sv" email={privacyContact()} />. Se personuppgiftsbiträdesavtalet för vad som gäller då.
            </p>
          ),
        },
      ]}
    />
  );
}
