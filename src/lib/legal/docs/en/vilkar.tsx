import { company } from "@/lib/company";
import { A, ContactRef, LegalDoc, UL } from "@/lib/legal/LegalDoc";
import { supplierIdentity } from "@/lib/legal/party";


export default function Doc() {
  const product = company.product;
  return (
    <LegalDoc
      locale="en"
      title="Subscription terms"
      print
      intro={
        <p>
          These terms apply between you as the customer and {supplierIdentity("en")} (&quot;we&quot;) when you create an
          account and use {product}. You accept the terms when you create an account.
        </p>
      }
      sections={[
        {
          h: "The service",
          body: (
            <>
              <p>
                {product} is a web-based system for short-term rentals: calendar and bookings, channel sync, an inbox for
                messages from booking channels and direct bookings, a booking page with card payment, tasks and operations,
                and the AI assistant Polaris AI.
              </p>
              <p>
                The service is provided as it is at any given time. We keep developing it and may change or remove features.
                If we remove something material that you use, we will give notice in advance. Features marked &quot;Coming
                soon&quot; are not part of the agreement.
              </p>
            </>
          ),
        },
        {
          h: "Account",
          body: (
            <>
              <p>
                The service is made for rental businesses. You confirm that you use it in connection with rentals, and that
                you have the right to enter into the agreement for the business you represent.
              </p>
              <p>
                You are responsible for the users you invite, for keeping the sign-in details secret, and for the information
                about the business being correct. Tell us immediately if you think someone has gained access to your account.
              </p>
            </>
          ),
        },
        {
          h: "Plans and prices",
          body: (
            <>
              <UL
                items={[
                  <><strong>Start</strong> (1 to 3 units): €26 per unit per month. Fee on direct bookings: 1%.</>,
                  <><strong>Proff</strong> (3 to 100 units): price by agreement. Fee on direct bookings: 0.5%.</>,
                  <><strong>Byrå</strong> (3 to 500 units or more): price by agreement. Fee on direct bookings: 0%.</>,
                ]}
              />
              <p>
                Prices are stated excluding VAT, which is added. All plans include a booking page. There is no free plan and
                no free trial period. For Proff and Byrå, the price in the quote you have accepted applies.
              </p>
              <p>
                If you get more units than your plan covers, we will contact you about a plan that fits.
              </p>
            </>
          ),
        },
        {
          h: "Payment",
          body: (
            <>
              <p>
                The subscription is paid by card, monthly in advance. Payment is handled by Stripe. The amount follows the
                number of units in the subscription. If you add or remove units, or change plan, the amount is adjusted
                proportionately.
              </p>
              <p>
                If a payment does not go through, we will notify you by email. If the amount is still unpaid 14 days after the
                notice, we may suspend access until it is paid. Amounts paid are not refunded, unless otherwise required by
                mandatory law.
              </p>
            </>
          ),
        },
        {
          h: "Direct bookings and fee",
          body: (
            <>
              <p>
                When a guest books and pays on your booking page, the payment goes through Stripe to your own Stripe account.
                We deduct the fee for your plan (1%, 0.5% or 0%) from what the guest pays. Stripe&apos;s card fee is added and
                goes to Stripe. To receive payments you must accept Stripe&apos;s own terms.
              </p>
              <p>
                The agreement for the stay is between you and the guest. You are the seller, and you are responsible for the
                terms, cancellation, refunds and any disputes about charges. We are not a party to the agreement with the
                guest.
              </p>
            </>
          ),
        },
        {
          h: "Your responsibility as a host",
          body: (
            <>
              <p>You are responsible for:</p>
              <UL
                items={[
                  "The content you enter: texts, photos, prices, house rules and messages. You must have the right to use it, and it must be correct",
                  "Complying with the rules that apply where you rent out, including registration or permit requirements, restrictions on short-term rentals, fire safety and consumer rules",
                  "Taxes and duties: tax on rental income, VAT and visitor levy or other local accommodation tax where applicable. Calculations in the service are aids, and you must check for yourself that they are correct for you",
                  "Complying with the terms of the booking channels you connect",
                  "Personal data about your guests. You are the controller, see the section on privacy",
                ]}
              />
              <p>The service must not be used for anything unlawful, to send unsolicited marketing, or in a way that harms the service or other customers.</p>
            </>
          ),
        },
        {
          h: "Channels and third parties",
          body: (
            <p>
              The service depends on third parties, such as booking channels, channel sync, the payment provider and lock
              providers. We do not control them. Sync with channels happens with a delay, and with calendar links (iCal) the
              delay can be considerable. Double bookings can therefore occur. You should keep an eye on conflict notifications
              and check your calendar.
            </p>
          ),
        },
        {
          h: "The AI assistant",
          body: (
            <p>
              Polaris AI produces suggested replies, translations, summaries and prices. At the &quot;Suggestions&quot; level,
              nothing is sent or changed without your approval. At the &quot;Semi-automatic&quot; level, Polaris AI can do simple
              things on its own, within the limits you have set. AI can make mistakes. You are responsible for what is sent to
              guests and for your prices, also when Polaris AI has produced the suggestion.
            </p>
          ),
        },
        {
          h: "Availability and support",
          body: (
            <p>
              We work to keep the service available and stable, but give no guarantee of uptime and no guaranteed response
              time for enquiries. The service may be unavailable due to maintenance, faults or circumstances at
              subprocessors. We give notice of planned maintenance that customers will notice, when we can.
            </p>
          ),
        },
        {
          h: "Privacy",
          body: (
            <p>
              For data about your guests, you are the controller and we are the processor. The{" "}
              <A href="/databehandleravtale">data processing agreement</A> is part of these terms and applies from the
              moment you start using the service. How we process data about you as a customer is set out in the{" "}
              <A href="/personvern">privacy policy</A>.
            </p>
          ),
        },
        {
          h: "Rights",
          body: (
            <p>
              We own the service, the software and the brand. You get a non-exclusive right to use the service for as long as
              the subscription runs. You own your data and your content. We only get the right to use it to deliver the
              service to you.
            </p>
          ),
        },
        {
          h: "Term and termination",
          body: (
            <>
              <p>
                The subscription runs month by month until it is terminated. You can cancel at any time in the dashboard.
                The cancellation takes effect at the end of the period you have paid for, and you have access until the end
                of that period. If you have a separate agreement on a commitment period in a quote, that agreement applies.
              </p>
              <p>
                We may terminate the agreement with 30 days&apos; notice. In the event of a material breach, such as
                non-payment after notice or unlawful use, we may suspend access or terminate the agreement with immediate
                effect.
              </p>
              <p>
                Export your data before the account is closed. After closure we delete it as described in the data processing
                agreement.
              </p>
            </>
          ),
        },
        {
          h: "Liability and limitation of liability",
          body: (
            <>
              <p>
                We are not liable for indirect loss, such as lost profit, lost bookings, double bookings, loss of data or
                claims from guests and other third parties. Nor are we liable for faults or downtime at booking channels,
                payment providers or other third parties, or for circumstances beyond our control.
              </p>
              <p>
                Our total liability in any twelve-month period is limited to what you have paid us in subscription fees in the
                twelve months before the claim arose. The limitations do not apply in the event of intent or gross negligence
                on our part.
              </p>
              <p>
                You indemnify us against claims from third parties arising from your content, your rental activity or a
                breach of these terms.
              </p>
            </>
          ),
        },
        {
          h: "Changes to terms and prices",
          body: (
            <p>
              We may change the terms and the prices. Changes that are to your disadvantage are notified by email to the
              account owner at least 30 days before they take effect. If you do not accept the change, you can cancel before
              it applies. If you continue to use the service after that, the new terms apply. Prices in an accepted quote are
              not changed during an agreed commitment period.
            </p>
          ),
        },
        {
          h: "Governing law and disputes",
          body: (
            <>
              <p>
                The terms are governed by Norwegian law. The parties shall first seek to resolve disputes amicably. If that
                does not succeed, the dispute is decided by the ordinary Norwegian courts, with Oslo District Court (Oslo
                tingrett) as the legal venue.
              </p>
              <p>
                Contact: <ContactRef locale="en" email={company.email || null} />.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
