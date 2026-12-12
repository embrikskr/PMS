# Samlet innboks

Koden ligger i `src/lib/inbox/`. Alle meldinger lagres i `conversations` og
`messages` (migrasjon 0004), uansett om de kommer fra en kanal, e-post eller SMS.

## Kilder

| Kilde | Inn | Ut | Tjeneste |
|---|---|---|---|
| Airbnb, Booking.com, Expedia | Channex-webhook (`message`-hendelser) + cron-reserve | Svar i samme tråd | Channex (krever `CHANNEX_ENABLED=true`) |
| E-post | `POST /api/inbox/email/inbound` | Svar med Reply-To som peker tilbake til samtalen | Postmark |
| SMS | `POST /api/inbox/sms/inbound` | Svar fra vårt nummer | Twilio |

Svar sendes alltid samme vei som gjesten sist skrev. Har gjesten ikke skrevet
ennå: kanaltråd hvis den finnes, ellers e-post, ellers SMS. Hvis ingen vei er
satt opp lagres meldingen med status `failed` og en forklaring.

Samme eksterne melding lagres bare én gang (unik indeks på
`messages.external_message_id`), så webhook og cron kan overlappe trygt.

## Sende fra dashboardet

- HTTP: `POST /api/inbox/conversations/{id}/messages` med `{ "text": "…" }`.
  Krever innlogget bruker med tilgang til samtalen (RLS). Svarer
  `{ message: { id, status, medium, sentAt, error } }`; 201 når sendt, 502 når
  sendingen feilet (meldingen er da lagret som `failed`).
- Serverkode: `sendMessage(conversationId, text, { organizationId, userId })`
  fra `@/lib/inbox/server`.

## Ruting av innkommende e-post og SMS

`inbox_routes` (migrasjon `20261212110000_inbox.sql`) sier hvilken
organisasjon en adresse eller et nummer hører til:

- E-post: mottakeradressen (f.eks. `post@hytta.no` videresendt til Postmark)
  eller token etter `+` i inbound-adressen. Svar på våre e-poster rutes
  automatisk via `+c_<samtale-ID>`.
- SMS: mottakernummeret i E.164 (`+4741000000`).

## Miljøvariabler

| Variabel | Bruk |
|---|---|
| `POSTMARK_SERVER_TOKEN` | Sende e-post |
| `INBOX_EMAIL_FROM` | Avsender, f.eks. `Fjordly <post@fjordly.no>` (verifisert i Postmark) |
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
