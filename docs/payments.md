# Betaling og fakturering

To pengestrømmer:

1. **Gjester betaler verter** for direktebookinger med kort (også Apple Pay og Google Pay) via Stripe. Vipps MobilePay og Swish er bygget, men skjult (`MOBILE_PAYMENTS_ENABLED` i `src/lib/payments/flags.ts`).
2. **Verter betaler for abonnementet** via Stripe Billing. **Start** (1–3 enheter) kjøpes selv: 149 kr per enhet per måned, antall = antall enheter, ingen prøveperiode. **Proff** og **Byrå** har pris etter avtale: kunden ber om tilbud, plattformadmin lager det i `/admin/tilbud`, kunden godtar det under Abonnement. Interne nøkler: `starter` = Start, `pro` = Proff, `business` = Byrå (`trial` i databasen betyr bare «ingen plan»).

Uten Stripe-nøkkel kjører alt i **demomodus**: betalinger og depositum simuleres.

## Lagring

`getPaymentStore()` (`src/lib/payments/store.ts`) gir Supabase-lageret (`supabase-store.ts`) når `NEXT_PUBLIC_SUPABASE_URL`, anon-nøkkelen og `SUPABASE_SERVICE_ROLE_KEY` er satt, ellers minnelageret med demodata. Supabase-lageret bruker service_role (gjestesiden, webhooks og cron har ingen innlogget bruker); tilgang sjekkes i rutene med `requireOrganizationId()` (`auth.ts`), som henter organisasjonen fra innlogget brukers sesjon og krever leder-rolle for endringer.

Tabeller: `20261212120000_payments.sql` (betalinger, hendelser, fakturaer, refusjoner, abonnement, tilbud) og `20261213050000_payments_persist.sql` (ekstra kolonner, `cancellation_policy_settings`, `damage_protection_settings`, `deposit_holds`). Land og mva-registrering leses fra `organizations`; `organizations.plan` følger `subscriptions` via trigger.

## Sider

| Rute | Hva |
| --- | --- |
| `/betal/[id]` | Betalingssiden gjesten får lenke til, på gjestens språk (nb, en, de, sv, da, fi). Vertens navn/logo øverst, avbestillingsregel, prisdetaljer med mva og besøksbidrag. |
| `/betal/[id]/kvittering` | Retur fra Stripe. Spør leverandøren direkte hvis webhooken ikke er kommet. |
| `/betal/[id]/demo` | Simulert betaling (bare i demomodus). |
| `/app/betalinger` | Betalingslenker, refusjon (etter regel eller eget beløp), fakturaer. |
| `/app/fakturaer/[id]` | Kvittering, faktura eller kreditnota, klar for utskrift/PDF. |
| `/app/abonnement` | Start, «Be om tilbud» for Proff/Byrå, tilbud med «Godta», kundeportal. Banner når abonnement mangler, er forfalt, sagt opp eller avsluttet (ingenting låses). |
| `/app/avtaler` | Skadedekning (skadegebyr/depositum) og avbestillingsregel: standard og per eiendom. Depositum-reservasjoner med ekte tilstand. |
| `/app/innstillinger/betaling` | Stripe Connect, mva-registrering, kommune for besøksbidrag, fakturaopplysninger. |
| `/admin/tilbud` | Plattformadmin: forespørsler og tilbud. Krever `FJORDLY_ADMIN_TOKEN`; åpent uten token bare i ren demo uten Supabase (innlogging på `/admin/logg-inn`). |

## API

| Metode | Rute | |
| --- | --- | --- |
| GET/POST | `/api/payments` | List / opprett betalingslenke (vert) |
| POST | `/api/payments/quote` | Prisberegning med mva og besøksbidrag |
| GET | `/api/payments/[id]` | Offentlig status for gjestesiden |
| POST | `/api/payments/[id]/checkout` | `{ method: "stripe" }` → `redirectUrl` |
| POST | `/api/payments/[id]/sync` | Hent fersk status fra leverandøren |
| GET | `/api/payments/[id]/refund` | Hva avbestillingsregelen gir i dag |
| POST | `/api/payments/[id]/refund` | `{ cancellation: true }` (serveren regner ut etter regelen) eller `{ overrideAmount }` (vertens eksplisitte beløp i øre). Lager kreditnota. |
| GET/POST | `/api/payments/cancellation` | Regel og refusjon for en booking (`?bookingId&propertyId`), og refusjon ved avbestilling |
| GET/PUT | `/api/payments/terms` | Avbestillingsregel og skadedekning, standard og per eiendom |
| GET | `/api/payments/deposits` | Depositum-reservasjoner |
| POST | `/api/payments/deposits/[id]` | `{ action: "place" \| "release" \| "capture", amount, reason }` |
| GET/POST | `/api/payments/cron` | Daglig jobb (Bearer `CRON_SECRET`): utløpte betalinger, depositum, antall enheter |
| POST | `/api/payments/[id]/cancel` | Avbryt en lenke som ikke er betalt |
| POST | `/api/webhooks/stripe` | Stripe-webhook (betalinger, abonnement, Connect) |
| POST | `/api/billing/checkout` | Start-abonnement: Stripe Checkout, eller oppdater antall enheter |
| POST | `/api/billing/portal` | Stripe kundeportal |
| POST | `/api/billing/quote-request` | Kunden ber om tilbud (varsler også intern innboks) |
| POST | `/api/billing/offers/[id]/accept` | Kunden godtar tilbudet → Stripe Checkout eller planbytte |
| GET/POST | `/api/admin/offers` | Admin: list / lag tilbud (beløp i øre ekskl. mva) |
| POST | `/api/admin/offers/[id]/withdraw` | Admin: trekk tilbud |
| GET | `/api/admin/quote-requests` | Admin: forespørsler |
| POST | `/api/billing/connect` | Stripe Connect-oppsett / Express-dashbord |
| GET/PUT | `/api/billing/settings` | Betalings- og avgiftsoppsett |

## Avbestilling og refusjon

Reglene ligger i `policies.ts` (fleksibel, moderat, streng, ingen refusjon). `getCancellationPolicy(orgId, propertyId)` gir eiendommens regel, ellers organisasjonens standard, ellers moderat. Regelen som gjaldt ved kjøp lagres på betalingen (`cancellationPolicyId`) og brukes ved refusjon. `refunds.ts` regner ut beløpet på serveren: prosent etter regelen av det som er trukket minus skadegebyr, minus tidligere refusjoner. Verten kan velge et annet beløp med `overrideAmount`.

## Skadegebyr og depositum

Verten velger per organisasjon og eventuelt per eiendom (`protection.ts`): ingen, skadegebyr eller depositum.

- **Skadegebyr**: egen prislinje (`damage_fee`), følger mva-satsen for overnatting, holdes utenfor besøksbidraget og refunderes ikke.
- **Depositum**: kortet lagres ved bookingen (Stripe Checkout med `setup_future_usage: off_session`). `deposits.ts` lager en `deposit_holds`-rad når betalingen er trukket. Cron legger reservasjonen (PaymentIntent med `capture_method: manual`) N dager før innsjekk, fornyer den etter 6 dager ved lange opphold og frigir den X dager etter utsjekk. Verten kan reservere, frigi og trekke helt eller delvis med begrunnelse på `/app/avtaler`.

Bookingsiden (`src/lib/booking/service.ts`) henter `getDamageProtection(orgId, propertyId, lang)`, legger `prot.lines` til prislinjene før `buildQuote()`, og sender `damageProtection`, `guestLang` og `sendReceipt: false` til `createPaymentRequest()` (bookingbekreftelsen inneholder betalt beløp, så gjesten får én e-post). Teksten fra `describeProtection()` vises på bookingsiden, i skjemaet og i bekreftelsen.

## Kvittering på e-post

Når en betaling er trukket, sendes kvittering til gjesten på gjestens språk (`receipt.ts`, tag `payment-receipt`), høyst én gang. Slås av per betaling med `sendReceipt: false` i `createPaymentRequest()`.

## Mva og besøksbidrag

Beregningen ligger i `src/lib/billing/tax.ts` og er dekket av tester.

- Norge og Sverige: 12 % på overnatting. Danmark: 25 %. Finland: 13,5 % fra 1.1.2026 (14 % i 2025). Satsene er datert, så gamle bookinger beregnes riktig.
- Rengjøring og obligatoriske gebyrer følger overnattingen. Frivillige tillegg (badestamp, sykkel) får alminnelig sats.
- Utleiere som ikke er mva-registrert får ingen mva (grensen i Norge er 50 000 kr på 12 måneder).
- **Besøksbidrag** (lov i kraft 1.7.2026): 3 % av overnattingsprisen ekskl. mva, for opphold under 30 netter, også ved privat utleie. Mva beregnes på toppen av avgiften. Tromsø, Vågan og Stranda fikk godkjenning 28.10.2026 og kan tidligst starte 1.1.2027. Startdato og eventuell sesong står i hver kommunes lokale forskrift og må bekreftes i `LODGING_TAX_RULES` før lansering.
- Refusjoner gir kreditnota med mva fordelt på satsene i originalen.

## Pengeflyt

- **Stripe**: Checkout Session med «destination charge» til vertens Stripe Connect Express-konto. Gebyret på direktebooking (Start 1 %, Proff 0,5 %, Byrå 0 %, eller tilbudets sats) tas som `application_fee_amount`. Refusjon reverserer overføringen og gebyret forholdsmessig. Har verten ikke koblet til Stripe ennå, går betalingen til plattformkontoen (kun aktuelt i test).
- **Webhooks**: signaturen verifiseres mot `STRIPE_WEBHOOK_SECRET` eller `STRIPE_CONNECT_WEBHOOK_SECRET`. Hver hendelse «tas» i `payment_events` (unik per leverandør + id) før behandling og merkes ferdig etterpå. Feiler behandlingen, slippes hendelsen og ruten svarer 500, så Stripes neste forsøk behandles. Status hentes alltid fra Stripe før noe endres, og et eldre forsøk kan aldri åpne en betaling som er betalt.

## Oppsett i Stripe

1. Sett `STRIPE_SECRET_KEY` (test: `sk_test_...`).
2. Slå på **Connect** (Express-kontoer, land NO/SE/DK/FI) og fyll ut plattformprofilen.
3. Webhook 1 (din konto): `https://<domene>/api/webhooks/stripe` med hendelsene under → `STRIPE_WEBHOOK_SECRET`.
4. Webhook 2 (**Connected accounts**): samme URL med `account.updated` → `STRIPE_CONNECT_WEBHOOK_SECRET`.
5. Mva på abonnementet: `STRIPE_AUTOMATIC_TAX=on` (Stripe Tax), eller lag en skattesats på 25 % (ekskl.) og sett `STRIPE_TAX_RATE_ID`.
6. Slå på kundeportalen (Settings → Billing → Customer portal): oppdatere kort, se fakturaer, si opp ved periodens slutt.
7. Produkt og pris for Start (149 kr per enhet per måned, lookup_key `fjordly_start_unit_monthly`) opprettes automatisk første gang noen kjøper. Tilbudspriser opprettes når kunden godtar.
8. Planlegg `/api/payments/cron` minst daglig med `Authorization: Bearer $CRON_SECRET`.

Hendelser på webhook 1: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`, `identity.verification_session.verified`, `identity.verification_session.requires_input`, `identity.verification_session.processing`, `identity.verification_session.canceled` (ID-sjekk før innsjekk, se docs/checkin.md).

Lokalt: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`. `npm test` kjører enhetstestene.

## Direktebooking

Offentlig bookingside per utleier: `/book/[org]` (søk på sted, datoer og gjester) og `/book/[org]/[eiendom]` (bilder, fasiliteter, kalender med pris per natt og opptatte datoer, prisoppsett med mva og besøksbidrag). Demo: `/book/nordichosts`.

Flyt: gjesten velger datoer → `POST /api/book/[org]/[eiendom]/reserve` regner prisen på nytt på serveren, lager en ubetalt booking (status «forespørsel») som holder datoene i 30 minutter, og en betaling med `bookingId` → gjesten sendes til `/betal/[id]` (kort). Når betalingen er trukket, bekreftes bookingen med innbetalt beløp. Utløper eller avbrytes betalingen, avbestilles bookingen og datoene frigis (`expireStaleHolds`, kjøres før hver ledighetssjekk; bør også kjøres av cron). Kommer betalingen etter at reservasjonen utløp og datoene er tatt av noen andre, refunderes hele beløpet automatisk (`refundLatePayment` i `src/lib/booking/hooks.ts`), og gjest og vert får e-post. Feiler refusjonen, står reservasjonen som `refund_needed`, feilen varsles og verten får beskjed om å refundere selv. En delvis refusjon oppdaterer bare betalt beløp og bekrefter aldri en avbestilt booking på nytt.

Besøksbidrag i gjestens pris følger kommuneregisteret i `src/lib/accounting/levy-registry.ts` (kommuner som er godkjent og har startdato) og vertens egne kommuneregler fra `/app/regler`, altså samme grunnlag som rapporten (`src/lib/billing/levy-rules.ts`).

Er Supabase satt opp uten `SUPABASE_SERVICE_ROLE_KEY` i produksjon, gir betalings- og reservasjonslageret en tydelig feil (`src/lib/payments/persistence.ts`) i stedet for å lagre i minnet. Oppsett av cron og miljøvariabler: `docs/drift.md`.

| Metode | Rute | |
| --- | --- | --- |
| GET | `/api/book/[org]/[eiendom]/availability?from&to` | Opptatte netter og pris per natt (øre), maks 120 dager |
| POST | `/api/book/[org]/[eiendom]/quote` | `{ checkIn, checkOut, guests }` → tilgjengelig, årsak, prisoppsett |
| POST | `/api/book/[org]/[eiendom]/reserve` | `{ checkIn, checkOut, adults, children, guest: { name, email, phone }, note }` → `payUrl`. Begrenset til 10 forsøk per minutt per IP. |

Datakilde: `getBookingRepo()` i `src/lib/booking`. I dag demo-adapteren (dashboardets demodata). `createDataBookingRepo(getPublicRepo())` i `src/lib/booking/data-repo.ts` er adapteren mot det felles datalaget, og kobles inn i `index.ts` når `src/lib/data` er på main.
