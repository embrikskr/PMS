# Innsjekk før ankomst: ID-sjekk, leiekontrakt og depositum

Verten slår på krav per eiendom (eller som standard for alle) under **Avtaler og depositum → ID og leiekontrakt** (`/app/avtaler`).

| Krav | Hvordan | Gjelder |
|---|---|---|
| ID-sjekk | Stripe Identity: pass, førerkort eller ID-kort + selfie | Alle bookinger (også Airbnb/Booking.com) |
| Leiekontrakt / husregler | Vertens egen tekst. Gjesten krysser av og skriver fullt navn. Versjon + SHA-256 av teksten lagres | Alle bookinger |
| Depositum | Kortreservasjon (manuell capture) nær innsjekk, se `src/lib/payments/deposits.ts` | Bare direktebookinger |

Gjesten gjør alt på `/innsjekk/[token]` (seks språk). Lenken kommer i bookingbekreftelsen (direktebooking), i stedet for `{{property.door_code}}` og `{{property.guidebook_url}}` i meldinger til alt er gjort, og som variabelen `{{guest.checkin_url}}`.
Kravene vises på bookingsiden før betaling, og kontrakten kan leses på `/book/[slug]/[listingId]/kontrakt`.

## Kode
- `src/lib/checkin/` – service, lagring (Supabase/minne), Stripe Identity, tekster
- `supabase/migrations/20261217000000_guest_checkin.sql` – `checkin_requirements`, `checkin_contract_versions`, `guest_checkins`
- API: `/api/checkin` (vert), `/api/checkin/[token]/{id,contract,demo}` (gjest)
- Webhook: `identity.verification_session.*` på den vanlige Stripe-webhooken
- Cron `/api/payments/cron` sletter dokumentbildene hos Stripe (redact) 14 dager etter utsjekk

## GDPR
Vi lagrer bare: bekreftet ja/nei, tidspunkt, om navnet på dokumentet stemte med bookingen (ja/nei), Stripes feilkode og VerificationSession-id. Aldri dokumentnummer, fødselsdato, bilder eller navnet fra dokumentet.

## Oppsett
- `STRIPE_SECRET_KEY` (samme som betaling). Stripe Identity må aktiveres i Stripe Dashboard (Identity → Get started). Uten nøkkel kjører en demo lokalt.
- Legg til `identity.verification_session.verified`, `.requires_input`, `.processing`, `.canceled` på webhooken.
- `STRIPE_EXTENDED_AUTH=1` (valgfritt): ber om forlenget kortreservasjon (opptil ~30 dager) for depositum. Krever at Stripe-kontoen har det. Uten det fornyes reservasjonen hver 6. dag.
