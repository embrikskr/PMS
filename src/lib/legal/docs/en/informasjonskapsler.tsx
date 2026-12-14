import { company } from "@/lib/company";
import { A, LegalDoc, UL } from "@/lib/legal/LegalDoc";


export default function Doc() {
  return (
    <LegalDoc
      locale="en"
      title="Cookies"
      intro={
        <p>
          {company.product} only sets cookies that are needed for the service to work. That is why we do not ask for consent
          in a separate window.
        </p>
      }
      sections={[
        {
          h: "Necessary",
          body: (
            <UL
              items={[
                <><strong>Sign-in</strong> (names starting with <code>sb-</code>): keeps you signed in. Set when you sign in.</>,
                <><strong>fj_org</strong>: remembers which organisation you are working in. Lasts for one year.</>,
                <><strong>fjordly_lang</strong> and <strong>guest_lang</strong>: remember the language you have chosen, on the website and on guest pages. Last for up to one year.</>,
                <><strong>fj_site_preview</strong>: used when a host previews their own website. Deleted when the browser is closed.</>,
              ]}
            />
          ),
        },
        {
          h: "Storage in the browser",
          body: (
            <p>
              The dashboard stores some display preferences and unfinished drafts locally in your browser. This is not sent to
              us and is not used for tracking.
            </p>
          ),
        },
        {
          h: "Statistics and marketing",
          body: (
            <p>
              We use no analytics tools and no cookies for statistics, marketing or tracking across websites.
            </p>
          ),
        },
        {
          h: "Payment",
          body: (
            <p>
              When you pay by card, you are sent to the payment page at Stripe. Stripe sets its own cookies there to complete
              the payment and prevent fraud. See <A href="/underleverandorer">subprocessors</A>.
            </p>
          ),
        },
        {
          h: "How to remove them",
          body: (
            <p>
              You can delete cookies in your browser settings. If you delete the sign-in cookie, you will be signed out.
            </p>
          ),
        },
      ]}
    />
  );
}
