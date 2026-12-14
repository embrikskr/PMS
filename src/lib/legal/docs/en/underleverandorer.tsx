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
            <th className="px-3 py-2 font-semibold">Supplier</th>
            <th className="px-3 py-2 font-semibold">Purpose</th>
            <th className="px-3 py-2 font-semibold">Data</th>
            <th className="px-3 py-2 font-semibold">Location</th>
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
                {s.transfer && <p className="mt-1 text-xs text-muted">Transfer mechanism: {s.transfer}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Doc() {
  const all = listSubprocessors("en");
  const always = all.filter((s) => s.use === "always");
  const optional = all.filter((s) => s.use === "optional" && s.personalData);
  const noData = all.filter((s) => !s.personalData);
  return (
    <LegalDoc
      locale="en"
      title="Subprocessors"
      print
      intro={
        <p>
          These are the suppliers {company.product} uses to deliver the service, and which may process personal data on our
          behalf and on behalf of our customers. The list is part of the{" "}
          <A href="/databehandleravtale">data processing agreement</A>.
        </p>
      }
      sections={[
        {
          h: "Used for all customers",
          body: <Table rows={always} />,
        },
        {
          h: "Used only when the feature is switched on",
          body: (
            <>
              <p>These suppliers only receive data when you have started using the feature they belong to.</p>
              <Table rows={optional} />
            </>
          ),
        },
        ...(noData.length
          ? [
              {
                h: "No personal data",
                body: (
                  <>
                    <p>These services receive no personal data. They are listed here for the sake of transparency.</p>
                    <Table rows={noData} />
                  </>
                ),
              },
            ]
          : []),
        {
          h: "Transfers out of the EU/EEA",
          body: (
            <p>
              The database is located in the EU. Some suppliers are US companies and may process data outside the EU/EEA.
              This applies to the AI assistant, among others: we do not promise that AI processing takes place in the EU.
              Such transfers are based on the EU Standard Contractual Clauses (SCCs) or another valid transfer mechanism
              under Chapter V of the General Data Protection Regulation (GDPR).
            </p>
          ),
        },
        {
          h: "Changes to the list",
          body: (
            <p>
              We notify customers by email at least {SUBPROCESSOR_NOTICE_DAYS} days before we start using a new subprocessor
              that will process guest data, and we update this page. If you have objections, you can write to us via{" "}
              <ContactRef locale="en" email={privacyContact()} />. See the data processing agreement for what applies in
              that case.
            </p>
          ),
        },
      ]}
    />
  );
}
