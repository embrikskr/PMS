import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";


export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  return (
    <LegalDoc
      locale="en"
      title="Privacy policy"
      intro={
        <p>
          This policy explains how {company.product} processes personal data about you when you visit the website or have an
          account, and about the guests that our customers register in the service.
        </p>
      }
      sections={[
        {
          h: "Who is responsible",
          body: (
            <>
              <p>
                <strong>Customer accounts and the website:</strong> {company.legalName ? supplierIdentity("en") : `The company behind ${company.product}`}{" "}
                is the controller for data about customers, users and visitors.
              </p>
              <p>
                <strong>Guest data:</strong> The host (our customer) is the controller for data about their guests. We are
                the processor and process the data only on behalf of the customer, under the{" "}
                <A href="/databehandleravtale">data processing agreement</A>. If you are a guest and have questions about
                your data, you should therefore first contact the host you booked with.
              </p>
              <p>
                Contact us about privacy: <ContactRef locale="en" email={contact} />.
              </p>
            </>
          ),
        },
        {
          h: "Data about customers and users",
          body: (
            <>
              <UL
                items={[
                  "Account: name, email, password (stored only as a hash), role and which organisation you belong to",
                  "Business: company name, organisation number, address and payout details you enter",
                  "Subscription: plan, number of units, invoices and payment status. Card details are held by Stripe, not by us",
                  "Use of the AI assistant: number of requests and usage per organisation, for cost control",
                  "Enquiries: what you write in the contact, demo and quote forms",
                  "Technical logs: IP address, time and error messages at our hosting providers",
                ]}
              />
              <p>
                The legal basis is the contract with you (GDPR Article 6(1)(b)), the statutory bookkeeping obligation for
                invoices (Article 6(1)(c)) and our legitimate interest in answering enquiries, keeping the service secure and
                fixing errors (Article 6(1)(f)).
              </p>
            </>
          ),
        },
        {
          h: "Data about guests",
          body: (
            <>
              <p>On behalf of the host we store what comes from the booking channels, from direct bookings, or what the host enters:</p>
              <UL
                items={[
                  "Name, email, phone, country and language",
                  "Bookings: dates, number of guests, amount and payment status",
                  "Messages between guest and host",
                  "The host's own notes and tags on the guest",
                  "Door codes and time periods when the host uses a smart lock",
                  "Reviews",
                ]}
              />
              <p>The host decides the purpose and is responsible for the legal basis, usually the contract for the stay.</p>
            </>
          ),
        },
        {
          h: "The AI assistant",
          body: (
            <p>
              When the host uses the AI assistant Polaris AI, the relevant message and the necessary booking details are sent to
              our AI provider, Anthropic, to produce a suggested reply, a translation or a summary. The processing may take
              place outside the EU/EEA and is then based on the EU Standard Contractual Clauses. Under the provider&apos;s
              terms, the content is not used to train AI models. Polaris AI makes no decisions with legal effect for the guest.
            </p>
          ),
        },
        {
          h: "Who we share data with",
          body: (
            <>
              <p>
                We use subprocessors for hosting, database, payment, email, channel sync and AI. All of them are on the{" "}
                <A href="/underleverandorer">list of subprocessors</A>, with the purpose, which data they receive and where
                the processing takes place. Some are used only when a feature is switched on.
              </p>
              <p>
                The database is located in the EU. Some suppliers may process data outside the EU/EEA. In that case we use a
                valid transfer mechanism, such as the EU Standard Contractual Clauses. We do not sell personal data and do
                not share it for marketing.
              </p>
            </>
          ),
        },
        {
          h: "How long we store data",
          body: (
            <UL
              items={[
                "Customer account: for as long as you are a customer. After the account is closed we delete the data no later than 90 days afterwards, with the exceptions below",
                "Guest data: for as long as the host has an account, or until the host deletes or anonymises the guest. There is currently no automatic deletion after a set time",
                "Accounting records (invoices, bookings with amounts): five years after the end of the financial year, as required by the Norwegian Bookkeeping Act. Anonymised guests are therefore kept as bookings and amounts without name and contact details",
                "Enquiries from forms: until the matter is closed, and for up to 12 months afterwards",
                "Backups: overwritten according to the database provider's normal routine",
              ]}
            />
          ),
        },
        {
          h: "Deletion and export of guest data",
          body: (
            <p>
              The host can retrieve everything stored about a guest (as a file), and delete or anonymise the guest, from the
              guest&apos;s page in the dashboard. Only the owner and administrators can do this, and every export and
              deletion is logged. Anonymisation removes name, email, phone, notes and message content. Bookings and amounts
              are kept without personal data for accounting purposes.
            </p>
          ),
        },
        {
          h: "Security",
          body: (
            <p>
              Data in transit is encrypted, the database is encrypted at the provider, each customer sees only their own
              data, and the database is backed up daily at the database provider. More about the measures is set out in the{" "}
              <A href="/databehandleravtale">data processing agreement</A>.
            </p>
          ),
        },
        {
          h: "Cookies",
          body: (
            <p>
              We only set necessary cookies: for sign-in, the selected organisation and the language choice. We do not use
              analytics or tracking tools and no cookies for marketing. See the{" "}
              <A href="/informasjonskapsler">overview of cookies</A>.
            </p>
          ),
        },
        {
          h: "Your rights",
          body: (
            <>
              <p>
                You have the right of access, rectification, erasure, restriction, data portability and the right to object
                to processing based on legitimate interest. Write to us via <ContactRef locale="en" email={contact} />. We
                reply within one month.
              </p>
              <p>
                If you are a guest of one of our customers, send the request to the host. If it comes to us, we forward it to
                the host.
              </p>
            </>
          ),
        },
        {
          h: "Complaints",
          body: (
            <p>
              If you believe we process data in breach of the rules, we would like to hear from you first. You can also
              lodge a complaint with the Norwegian Data Protection Authority (Datatilsynet), see{" "}
              <a href="https://www.datatilsynet.no" className="font-medium text-fjord-700 underline" rel="noreferrer">
                datatilsynet.no
              </a>
              .
            </p>
          ),
        },
        {
          h: "Changes",
          body: (
            <p>
              {name} may update this policy when the service or the rules change. The date at the top shows the latest
              change. Material changes are notified to customers by email.
            </p>
          ),
        },
      ]}
    />
  );
}
