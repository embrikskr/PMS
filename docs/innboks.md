# Innboks

Koden ligger i `src/lib/inbox/`. Innboksen viser meldinger fra bookingkanalene og fra gjester som booker direkte. Alle meldinger lagres i `conversations` og `messages`.

## Slik sendes et svar

| Gjest | Sendes | Krever |
|---|---|---|
| Direktebooking med e-post | Som e-post via `sendEmail`. Reply-To er organisasjonens kontakt-e-post (eller innlogget brukers), så svar fra gjesten kommer til vertens egen e-post, ikke til innboksen. UI sier dette. | `RESEND_API_KEY` eller `POSTMARK_SERVER_TOKEN` |
| Airbnb, Booking.com, Vrbo, Expedia | I kanalens tråd via Channex | `CHANNEX_ENABLED=true` og en kanaltråd |
| Kanalgjest uten Channex (iCal) | Kan ikke sendes. UI viser «Svar i Airbnb» med lenke, og teksten kan kopieres. | – |

Kanalgjester får aldri e-post eller SMS utenom kanalen. `describeSend()` i `send-mode.ts` avgjør hva UI viser, `chooseMedium()` i `service.ts` hva som faktisk skjer. Feiler sendingen, lagres meldingen med status `failed` og en forklaring.

E-postinnboks (Postmark inbound) og SMS (Twilio) ligger i koden, men er skjult: transportene registreres bare med `INBOX_EMAIL_INBOX_ENABLED=1` / `INBOX_SMS_ENABLED=1`.

Samme eksterne melding lagres bare én gang (unik indeks på `messages.external_message_id`), så webhook og cron kan overlappe trygt.

## Hurtigsvar

Tabell `quick_replies` (migrasjon `20261213090000_inbox_ai.sql`): tittel, tekst, språk, rekkefølge per organisasjon. Nye organisasjoner får et lite standardsett uten koder (trigger i databasen, og i minnet i demo). Verten administrerer dem fra innboksen («Administrer hurtigsvar»). Bare eier, administrator og leder kan endre.

Variabler: `{{gjest.fornavn}}`, `{{innsjekk}}`, `{{utsjekk}}`, `{{innsjekktid}}`, `{{utsjekktid}}`, `{{eiendom.navn}}`, `{{adresse}}`, `{{dørkode}}`, `{{wifi}}`, `{{guide_lenke}}`. De fylles ut for samtalen (`fillQuickReply` i `quick-replies.ts`). Dørkoden leses fra smartlås-laget for bookingen. En variabel uten verdi blir aldri gjettet: den settes inn som `[FYLL INN: dørkode]`, og meldinger med en slik markør eller `{{…}}` stoppes både i UI og i API-et.

| Endepunkt | Hva |
|---|---|
| `GET/POST/PUT /api/inbox/quick-replies` | Liste, opprett, ny rekkefølge (`{order: [id]}`) |
| `PATCH/DELETE /api/inbox/quick-replies/{id}` | Endre, slett |
| `GET /api/inbox/conversations/{id}/context` | Ekte fakta til variabler og AI (dørkode, guidelenke, adresse) og hvordan svaret sendes |

## Oversettelse og sammendrag

- `POST /api/inbox/translate` `{conversationId, messageId}`: oversetter en innkommende melding til vertens språk og lagrer den i `messages.translated_body`, så samme melding bare oversettes én gang. Vises under originalen. «Oversett automatisk» er en innstilling (`organizations.settings.inbox_auto_translate`).
- Verten kan skrive på eget språk og velge «Oversett til gjestens språk» før sending (`translate`-oppgaven i `/api/ai`).
- `GET/POST /api/inbox/conversations/{id}/summary`: sammendrag for lange samtaler, lagret i `conversation_summaries`. Lages på nytt bare når det har kommet nye meldinger og verten trykker «Oppdater».

## Hurtighandlinger

«Åpne booking», «Endre datoer» (bookingsiden for direktebookinger, kanalens side for kanalbookinger) og «Ny oppgave» (oppretter en oppgave i datalaget knyttet til eiendom og booking).

## Sende fra dashboardet

- HTTP: `POST /api/inbox/conversations/{id}/messages` med `{ "text": "…", "draftId"?: "…" }`.
  Krever innlogget bruker med tilgang til samtalen (RLS). Svarer
  `{ message: { id, status, medium, sentAt, error } }`; 201 når sendt, 502 når
  sendingen feilet (meldingen er da lagret som `failed`). `draftId` er et AI-utkast som slettes når meldingen er sendt.
- Serverkode: `sendMessage(conversationId, text, { organizationId, userId })`
  fra `@/lib/inbox/server`.

## Ruting av innkommende e-post og SMS (skjult, bare når slått på)

`inbox_routes` (migrasjon `20261212110000_inbox.sql`) sier hvilken
organisasjon en adresse eller et nummer hører til:

- E-post: mottakeradressen (f.eks. `post@hytta.no` videresendt til Postmark)
  eller token etter `+` i inbound-adressen. Svar på våre e-poster rutes
  automatisk via `+c_<samtale-ID>`.
- SMS: mottakernummeret i E.164 (`+4741000000`).

## Miljøvariabler

| Variabel | Bruk |
|---|---|
| `POSTMARK_SERVER_TOKEN` | Sende e-post (også brukt av felles `sendEmail`) |
| `INBOX_EMAIL_FROM` | Avsender, f.eks. `Northguest <post@northguest.com>` (verifisert i Postmark) |
| `POSTMARK_INBOUND_ADDRESS` | Inbound-adressen fra Postmark, f.eks. `abc123@inbound.postmarkapp.com` |
| `INBOX_EMAIL_WEBHOOK_SECRET` | Passord i webhook-URL-en: `https://postmark:<hemmelighet>@<domene>/api/inbox/email/inbound` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | SMS |
| `PUBLIC_APP_URL` | Offentlig URL, trengs for å sjekke Twilio-signaturen |

Uten disse er den aktuelle kilden bare av; resten virker.

## Ikke bekreftet ennå

- Navn og felter på Channex sin webhook for meldinger (vi leser tråd-ID fra
  `message_thread_id`, `thread_id` eller `message_thread.id`). Cron-reserven
  henter uansett nye meldinger hvert kvarter.
- Ingenting er testet mot ekte Postmark, Twilio eller Channex; alt er testet
  med falske svar (`npm test`).
