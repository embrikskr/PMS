import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { privacyContact, supplierIdentity, supplierName } from "@/lib/legal/party";
import { listSubprocessors, SUBPROCESSOR_NOTICE_DAYS } from "@/lib/legal/subprocessors";


/** Liten forbokstav midt i en setning, men ikke for forkortelser som AI og SMS. */
const lowerFirst = (t: string) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

export default function Doc() {
  const name = supplierName();
  const contact = privacyContact();
  const subs = listSubprocessors("en").filter((s) => s.personalData);
  return (
    <LegalDoc
      locale="en"
      title="Data processing agreement"
      print
      intro={
        <>
          <p>
            This agreement governs how {name} processes personal data on behalf of the customer, under Article 28 of the
            General Data Protection Regulation (GDPR). The customer is the controller for data about its guests. We are the
            processor.
          </p>
          <p className="mt-4 text-base">
            The agreement is part of the <A href="/vilkar">terms</A> and applies from the moment the customer starts using
            the service. It does not need to be signed to apply.
          </p>
        </>
      }
      sections={[
        {
          h: "Parties",
          body: (
            <>
              <p>
                <strong>Controller:</strong> the customer, meaning the business or person that has created an account in{" "}
                {company.product} (&quot;the customer&quot;).
              </p>
              <p>
                <strong>Processor:</strong> {supplierIdentity("en")} (&quot;the supplier&quot;, &quot;we&quot;).
              </p>
              <p>
                For data about the customer&apos;s own users and invoicing, the supplier is itself the controller. This is
                described in the <A href="/personvern">privacy policy</A> and is not covered by this agreement.
              </p>
            </>
          ),
        },
        {
          h: "Purpose and duration",
          body: (
            <>
              <p>
                We process personal data only to deliver the service to the customer: administration of bookings and
                calendar, channel sync, messages to and from guests, payment for direct bookings, running tasks such as
                cleaning and access, AI suggestions when the customer uses them, and error correction, security and backups.
              </p>
              <p>The processing lasts for as long as the customer has an account, and until the data has been deleted under section 13.</p>
            </>
          ),
        },
        {
          h: "Data subjects and data",
          body: (
            <>
              <p>
                <strong>Categories of data subjects:</strong> the customer&apos;s guests and fellow travellers that the
                customer registers, and persons the customer enters as owners, cleaners or other partners.
              </p>
              <p>
                <strong>Types of data:</strong>
              </p>
              <UL
                items={[
                  "Name, email, phone, country and language",
                  "Bookings: dates, number of guests, amount, payment status and booking channel",
                  "Messages between the customer and the guest, and notes the customer writes about the guest",
                  "Door codes and time periods when a smart lock is in use",
                  "Reviews from guests",
                ]}
              />
              <p>
                The service is not made for special categories of personal data (such as health data). The customer must not
                enter such data beyond what a guest writes in a message. Card numbers are processed by the payment provider
                and are not stored by us.
              </p>
            </>
          ),
        },
        {
          h: "Instructions",
          body: (
            <>
              <p>
                We process the data only on documented instructions from the customer. The terms, this agreement and the
                customer&apos;s use of and settings in the service constitute the instructions. We do not use guest data for
                our own purposes, and we do not sell it.
              </p>
              <p>
                If we believe an instruction is in breach of data protection law, we will tell the customer. If we are
                required by law to process data in another way, we will notify the customer first, as far as the law allows.
              </p>
            </>
          ),
        },
        {
          h: "The customer's responsibility",
          body: (
            <p>
              The customer is responsible for there being a legal basis for the processing, for informing its guests, and for
              the data the customer enters being correct and necessary. The customer controls who in its own business has
              access to the service.
            </p>
          ),
        },
        {
          h: "Confidentiality",
          body: (
            <p>
              Only persons who need it to deliver the service have access to the data. They are bound by a duty of
              confidentiality by contract or by law. The duty of confidentiality also applies after the agreement has ended.
            </p>
          ),
        },
        {
          h: "Security",
          body: (
            <>
              <p>We have measures appropriate to the risk, under GDPR Article 32. Today these include:</p>
              <UL
                items={[
                  "Encrypted transfer (TLS) between the browser, the service and subprocessors",
                  "Encrypted storage of the database at the database provider",
                  "Separation between customers in the database (row-level security), so that a customer only sees its own data",
                  "Role-based access for the customer's users. Export and deletion of guest data are reserved for the owner and administrators",
                  "Passwords are stored only as a salted hash at the sign-in provider",
                  "Daily backups of the database at the database provider",
                  "A log of exports and deletions of guest data",
                ]}
              />
              <p>
                We give no guarantee of uptime or recovery time. The measures may change over time, but the level of security
                shall not be lowered.
              </p>
            </>
          ),
        },
        {
          h: "Subprocessors",
          body: (
            <>
              <p>
                The customer gives us a general authorisation to use subprocessors. We enter into a data processing agreement
                with each of them with obligations at least as strict as those here, and we are liable to the customer for
                what they do.
              </p>
              <p>Subprocessors when the agreement is entered into:</p>
              <UL
                items={subs.map((s) => (
                  <>
                    <strong>{s.name}</strong> ({s.entity}): {lowerFirst(s.purpose)}.{" "}
                    {s.condition ? `${s.condition}.` : ""}
                  </>
                ))}
              />
              <p>
                The current list is on the <A href="/underleverandorer">subprocessors page</A>. We notify the customer by
                email at least {SUBPROCESSOR_NOTICE_DAYS} days before a new subprocessor is taken into use or one is
                replaced. The customer may object within that period. If we find no solution, the customer may terminate the
                service with effect from the date the change takes effect.
              </p>
            </>
          ),
        },
        {
          h: "Transfers to countries outside the EU/EEA",
          body: (
            <p>
              The database is located in the EU. Some subprocessors may process data outside the EU/EEA, in particular in the
              USA. This applies to the AI provider and the email provider, among others. Such transfers only take place with
              a valid transfer mechanism under GDPR Chapter V, such as the EU Standard Contractual Clauses (SCCs) or an
              adequacy decision. Which suppliers this applies to is shown in the list of subprocessors.
            </p>
          ),
        },
        {
          h: "Assistance to the customer",
          body: (
            <>
              <p>
                The customer can retrieve and delete data about a guest in the dashboard: the guest&apos;s page has
                &quot;Export data&quot; and &quot;Delete/anonymise guest&quot;. Bookings and amounts are kept in anonymised
                form because the Norwegian Bookkeeping Act requires accounting records to be kept for five years.
              </p>
              <p>
                If we receive a request directly from a guest about access, rectification or erasure, we forward it to the
                customer without undue delay and do not reply on the customer&apos;s behalf. We also assist, as far as is
                reasonable, with data protection impact assessments and prior consultation with the Norwegian Data
                Protection Authority (Datatilsynet) when the customer needs it.
              </p>
            </>
          ),
        },
        {
          h: "Personal data breaches",
          body: (
            <p>
              If we discover a personal data breach affecting the customer&apos;s data, we notify the customer without undue
              delay after becoming aware of it. The notice is sent to the email address of the account owner and states what
              has happened, which data and approximately how many data subjects are affected, the likely consequences and
              what we have done and propose to do. It is the customer that notifies the Norwegian Data Protection Authority
              (Datatilsynet) and the data subjects when required.
            </p>
          ),
        },
        {
          h: "Documentation and audit",
          body: (
            <p>
              We give the customer the information needed to demonstrate that the obligations in GDPR Article 28 are met. The
              customer may request an audit once a year, or more often in the event of a specific breach. The audit is agreed
              with at least 30 days&apos; notice, and is carried out during normal working hours and in such a way that other
              customers&apos; data does not become accessible. Each party bears its own costs. Audits of subprocessors take
              place through their own reports and certifications.
            </p>
          ),
        },
        {
          h: "Deletion and return",
          body: (
            <>
              <p>
                The customer can export its data from the dashboard at any time. When the agreement ends, the customer may
                request that the data be deleted or handed over. We delete the customer&apos;s guest data no later than 90
                days after the account is closed, unless the law requires us to keep it longer.
              </p>
              <p>
                Backups are overwritten according to the database provider&apos;s normal routine and are not used for
                anything other than recovery in the meantime.
              </p>
            </>
          ),
        },
        {
          h: "Liability, duration and governing law",
          body: (
            <>
              <p>
                The limitation of liability in the terms also applies to this agreement, as far as the law allows. It does
                not limit the rights of data subjects under GDPR Article 82.
              </p>
              <p>
                The agreement applies for as long as we process personal data for the customer. In the event of conflict
                concerning the processing of personal data, this agreement takes precedence over the terms. The agreement is
                governed by Norwegian law, with the same legal venue as the terms.
              </p>
              <p>
                Questions about the agreement: <ContactRef locale="en" email={contact} />.
              </p>
            </>
          ),
        },
      ]}
      after={
        <div className="mt-14 hidden print:block">
          <p className="text-sm text-ink/80">
            The agreement applies without a signature. The fields below can be used by customers who want a signed copy.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold">Controller (the customer)</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Place, date and signature</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Name, business and organisation number</p>
            </div>
            <div>
              <p className="font-semibold">Processor{company.legalName ? ` (${company.legalName})` : ""}</p>
              <p className="mt-12 border-t border-ink/40 pt-1">Place, date and signature</p>
              <p className="mt-10 border-t border-ink/40 pt-1">Name and role</p>
            </div>
          </div>
        </div>
      }
    />
  );
}
