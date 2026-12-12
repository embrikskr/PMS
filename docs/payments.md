# Betaling og fakturering

Fjordly tar betalt på to måter:

1. **Gjester betaler verter** for direktebookinger, med Vipps MobilePay (Norge, Danmark, Finland) eller kort, Apple Pay og Google Pay via Stripe. Swish for Sverige kommer senere (grensesnittet `PaymentProvider` er laget for det).
2. **Verter betaler Fjordly** for abonnementet, via Stripe Billing. Bare 1–3 enheter har fast pris (Start gratis, Pro per enhet). Bedrifter med flere enheter ber om tilbud og får en egen pris som Fjordly-admin setter (per enhet eller fast beløp, eget gebyr på direktebooking, gratisdager). Kunden godtar tilbudet i dashboardet, og det lages en egen Stripe-pris for det.

Uten nøkler kjører alt i **demomodus**: betalinger simuleres, og demodata vises i dashboardet.

## Sider

| Rute | Hva |
| --- | --- |
| `/betal/[id]` | Betalingssiden gjesten får lenke til. Prisdetaljer med mva og besøksbidrag, valg mellom Vipps MobilePay og kort. |
| `/betal/[id]/kvittering` | Retur fra Vipps/Stripe. Spør leverandøren direkte hvis webhooken ikke er kommet. |
| `/betal/[id]/demo` | Simulert betaling (bare i demomodus). |
| `/app/betalinger` | Oversikt for verten: nøkkeltall, betalingslenker, refusjon, fakturaer. |
| `/app/fakturaer/[id]` | Kvittering, faktura eller kreditnota, klar for utskrift/PDF. |
| `/app/abonnement` | Fast pris for 1–3 enheter, «Be om tilbud» for flere, og tilbudet med «Godta» når det finnes. Kundeportal. |
| `/admin/tilbud` | Fjordly-admin: forespørsler og tilbud med egen pris per bedrift. |
| `/app/innstillinger/betaling` | Vipps-salgsenhet, Stripe Connect, mva-registrering, kommune for besøksbidrag, fakturaopplysninger. |

## API

| Metode | Rute | |
| --- | --- | --- |
| GET/POST | `/api/payments` | List / opprett betalingslenke (vert) |
| POST | `/api/payments/quote` | Prisberegning med mva og besøksbidrag |
| GET | `/api/payments/[id]` | Offentlig status for gjestesiden |
| POST | `/api/payments/[id]/checkout` | `{ method: "vipps" \| "stripe" }` → `redirectUrl` |
| POST | `/api/payments/[id]/sync` | Hent fersk status fra leverandøren |
| POST | `/api/payments/[id]/refund` | `{ amount, reason }`, beløp i øre. Lager kreditnota. |
| POST | `/api/payments/[id]/cancel` | Avbryt en lenke som ikke er betalt |
| POST | `/api/webhooks/stripe` | Stripe-webhook (betalinger, abonnement, Connect) |
| POST | `/api/webhooks/vipps` | Vipps MobilePay-webhook (HMAC-signert) |
| POST | `/api/billing/checkout` | `{ plan, interval, units }` → Stripe Checkout eller planbytte |
| POST | `/api/billing/portal` | Stripe kundeportal |
| POST | `/api/billing/quote-request` | Kunden ber om tilbud |
| POST | `/api/billing/offers/[id]/accept` | Kunden godtar tilbudet → Stripe Checkout eller planbytte |
| GET/POST | `/api/admin/offers` | Admin: list / lag tilbud (beløp i øre ekskl. mva) |
| POST | `/api/admin/offers/[id]/withdraw` | Admin: trekk tilbud |
| GET | `/api/admin/quote-requests` | Admin: forespørsler |
| POST | `/api/billing/connect` | Stripe Connect-oppsett / Express-dashbord |
| GET/PUT | `/api/billing/settings` | Betalings- og avgiftsoppsett |

## Mva og besøksbidrag

Beregningen ligger i `src/lib/billing/tax.ts` og er dekket av tester.

- Norge og Sverige: 12 % på overnatting. Danmark: 25 %. Finland: 13,5 % fra 1.1.2026 (14 % i 2025). Satsene er datert, så gamle bookinger beregnes riktig.
- Rengjøring og obligatoriske gebyrer følger overnattingen. Frivillige tillegg (badestamp, sykkel) får alminnelig sats.
- Utleiere som ikke er mva-registrert får ingen mva (grensen i Norge er 50 000 kr på 12 måneder).
- **Besøksbidrag** (lov i kraft 1.7.2026): 3 % av overnattingsprisen ekskl. mva, for opphold under 30 netter, også ved privat utleie. Mva beregnes på toppen av avgiften. Tromsø, Vågan og Stranda fikk godkjenning 28.10.2026 og kan tidligst starte 1.1.2027. Startdato og eventuell sesong står i hver kommunes lokale forskrift og må bekreftes i `LODGING_TAX_RULES` før lansering.
- Refusjoner gir kreditnota med mva fordelt på satsene i originalen.

## Pengeflyt

- **Stripe**: Checkout Session med «destination charge» til vertens Stripe Connect Express-konto. Plattformgebyr på Start-planen (1,5 %) tas som `application_fee_amount`. Refusjon reverserer overføringen og gebyret. Har verten ikke koblet til Stripe ennå, går betalingen til plattformkontoen (kun aktuelt i test).
- **Vipps MobilePay**: ePayment API v1, `WEB_REDIRECT`. Fjordly bruker partnernøkler og vertens salgsenhet (MSN). Betalingen reserveres og trekkes med en gang (booking regnes som levert ved bekreftelse). Webhooks verifiseres med HMAC-SHA256, og status hentes alltid fra API-et før noe endres.
- Alle webhook-hendelser lagres i `payment_events` med unik id, så samme hendelse aldri behandles to ganger.

## Database

`supabase/migrations/20261212120000_payments.sql`: `payment_accounts`, `payments`, `payment_events`, `invoices`, `invoice_lines`, `refunds`, `subscriptions`, `billing_offers`, `quote_requests`. Beløp i øre (`*_minor`). Fakturaer kan ikke endres eller slettes (trigger), bare krediteres. `subscriptions` holder `organizations.plan` i synk, og `payments` holder `bookings.paid_amount` i synk.

Koden bruker i dag en minnebasert `PaymentStore` (`src/lib/payments/store.ts`) med demodata. Supabase-implementasjonen av samme grensesnitt kobles inn når innloggingen er slått sammen, sammen med `requireOrganizationId()` i `src/lib/payments/auth.ts` (som avviser vertsendepunkter i produksjon til da).

Admin-endepunktene er åpne lokalt. I produksjon krever de `FJORDLY_ADMIN_TOKEN` (Bearer eller informasjonskapselen `fj_admin`) til innloggingen får en egen plattformadmin-rolle.

## Oppsett i testmodus

1. Kopier `.env.example` til `.env.local`.
2. Stripe: lag en testkonto, sett `STRIPE_SECRET_KEY=sk_test_...`, kjør `node scripts/stripe-setup.mjs`, og sett `STRIPE_TAX_RATE_ID`. Lokalt: `stripe listen --forward-to localhost:3000/api/webhooks/stripe` og sett `STRIPE_WEBHOOK_SECRET`. Slå på Connect i Stripe Dashboard.
3. Vipps MobilePay: få testnøkler fra Vipps MobilePay-portalen (testmiljø), sett `VIPPS_*`, og kjør `node --env-file=.env.local scripts/vipps-webhooks.mjs https://<offentlig-url>/api/webhooks/vipps`. Test med Vipps MobilePay sin test-app.
4. `npm test` kjører enhetstestene.

Stripe-hendelser å abonnere på: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `account.updated` (Connect).

## Direktebooking

Offentlig bookingside per utleier: `/book/[org]` (søk på sted, datoer og gjester) og `/book/[org]/[eiendom]` (bilder, fasiliteter, kalender med pris per natt og opptatte datoer, prisoppsett med mva og besøksbidrag). Demo: `/book/nordichosts`.

Flyt: gjesten velger datoer → `POST /api/book/[org]/[eiendom]/reserve` regner prisen på nytt på serveren, lager en ubetalt booking (status «forespørsel») som holder datoene i 30 minutter, og en betaling med `bookingId` → gjesten sendes til `/betal/[id]` (Vipps MobilePay eller kort). Når betalingen er trukket, bekreftes bookingen med innbetalt beløp. Utløper eller avbrytes betalingen, avbestilles bookingen og datoene frigis (`expireStaleHolds`, kjøres før hver ledighetssjekk; bør også kjøres av cron).

| Metode | Rute | |
| --- | --- | --- |
| GET | `/api/book/[org]/[eiendom]/availability?from&to` | Opptatte netter og pris per natt (øre), maks 120 dager |
| POST | `/api/book/[org]/[eiendom]/quote` | `{ checkIn, checkOut, guests }` → tilgjengelig, årsak, prisoppsett |
| POST | `/api/book/[org]/[eiendom]/reserve` | `{ checkIn, checkOut, adults, children, guest: { name, email, phone }, note }` → `payUrl`. Begrenset til 10 forsøk per minutt per IP. |

Datakilde: `getBookingRepo()` i `src/lib/booking`. I dag demo-adapteren (dashboardets demodata). `createDataBookingRepo(getPublicRepo())` i `src/lib/booking/data-repo.ts` er adapteren mot det felles datalaget, og kobles inn i `index.ts` når `src/lib/data` er på main.
