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
            <th className="px-3 py-2 font-semibold">Toimittaja</th>
            <th className="px-3 py-2 font-semibold">Tarkoitus</th>
            <th className="px-3 py-2 font-semibold">Tiedot</th>
            <th className="px-3 py-2 font-semibold">Sijainti</th>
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
                {s.transfer && <p className="mt-1 text-xs text-muted">Siirtoperuste: {s.transfer}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Doc() {
  const all = listSubprocessors("fi");
  const always = all.filter((s) => s.use === "always");
  const optional = all.filter((s) => s.use === "optional" && s.personalData);
  const noData = all.filter((s) => !s.personalData);
  return (
    <LegalDoc
      locale="fi"
      title="Alihankkijat"
      print
      intro={
        <p>
          Tässä ovat toimittajat, joita {company.product} käyttää palvelun toimittamiseen ja jotka voivat käsitellä
          henkilötietoja meidän ja asiakkaidemme lukuun. Luettelo on osa{" "}
          <A href="/databehandleravtale">tietojenkäsittelysopimusta</A>.
        </p>
      }
      sections={[
        {
          h: "Käytössä kaikilla asiakkailla",
          body: <Table rows={always} />,
        },
        {
          h: "Käytössä vain, kun toiminto on otettu käyttöön",
          body: (
            <>
              <p>Nämä toimittajat saavat tietoja vain, kun olet ottanut käyttöön toiminnon, johon ne liittyvät.</p>
              <Table rows={optional} />
            </>
          ),
        },
        ...(noData.length
          ? [
              {
                h: "Ei henkilötietoja",
                body: (
                  <>
                    <p>Nämä palvelut eivät saa henkilötietoja. Ne mainitaan tässä avoimuuden vuoksi.</p>
                    <Table rows={noData} />
                  </>
                ),
              },
            ]
          : []),
        {
          h: "Siirrot EU/ETA-alueen ulkopuolelle",
          body: (
            <p>
              Tietokanta sijaitsee EU:ssa. Jotkin toimittajat ovat yhdysvaltalaisia yhtiöitä ja voivat käsitellä tietoja
              EU/ETA-alueen ulkopuolella. Tämä koskee muun muassa tekoälyavustajaa: emme lupaa, että tekoälykäsittely
              tapahtuu EU:ssa. Tällaiset siirrot perustuvat EU:n vakiolausekkeisiin (SCC) tai muuhun yleisen
              tietosuoja-asetuksen V luvun mukaiseen pätevään siirtoperusteeseen.
            </p>
          ),
        },
        {
          h: "Luettelon muutokset",
          body: (
            <p>
              Ilmoitamme asiakkaille sähköpostitse vähintään {SUBPROCESSOR_NOTICE_DAYS} päivää ennen kuin otamme käyttöön
              uuden alihankkijan, joka käsittelee vierastietoja, ja päivitämme tämän sivun. Jos vastustat muutosta, ota
              yhteyttä: <ContactRef locale="fi" email={privacyContact()} />. Tietojenkäsittelysopimuksessa kerrotaan, mitä
              silloin sovelletaan.
            </p>
          ),
        },
      ]}
    />
  );
}
