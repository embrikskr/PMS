# Kanalsynk (iCal og Channex)

Kanallaget ligger i `src/lib/channels/`. Det er bygget rundt én kontrakt,
`ChannelProvider` (`provider.ts`), som er formet etter Channex sin API:
tilgjengelighet (`/availability`), priser og restriksjoner (`/restrictions`)
og booking-revisjoner (`/booking_revisions/feed` + ack). iCal er en enklere
adapter mot samme kontrakt, så resten av systemet trenger ikke vite hvilken
som er i bruk.

| | iCal | Channex |
|---|---|---|
| Importere bookinger | Ja (henter kanalens .ics) | Ja (revisjonsfeed + webhook) |
| Eksportere kalender | Ja (`/api/ical/<token>.ics`) | – |
| Pushe tilgjengelighet | Nei (kanalen henter eksporten selv) | Ja |
| Pushe priser/min. opphold | Nei | Ja (fra `unit_calendar`) |
| Gjestedata og beløp | Nei | Ja |
| Forsinkelse | Kanalenes egen henting (ofte 1–3 t) | Sekunder |

## Slik flyter det

1. **Import.** `POST/GET /api/channels/sync` (cron) går gjennom alle
   `channel_connections`. For iCal hentes lenken trygt (kun https, ingen
   interne adresser, maks 5 MB, 15 s tidsavbrudd, ETag/If-Modified-Since),
   tolkes, og sammenlignes med forrige import i `channel_external_events`:
   nye hendelser blir bookinger, endrede oppdateres, forsvunne fremtidige
   avlyses. Opphold som er over avlyses aldri, og hvis en feed plutselig er
   tom mens vi hadde 3+ kommende opphold, avlyser vi ingenting og logger en
   advarsel.
2. **Konflikter.** Etter hver synk regnes overlapp for enheten ut på nytt
   (`booking_conflicts`). `double_booking` er ekte dobbeltbooking.
   `possible_echo` er to reservasjoner med nøyaktig samme datoer fra ulike
   kanaler, som oftest vår egen booking som kommer tilbake via en annen
   kanals iCal. En blokk med samme datoer fra en annen kanal regnes som ekko
   og ignoreres.
3. **Eksport.** Hver kobling/enhet får en hemmelig lenke i
   `ical_export_tokens`. Kalenderen viser bare "Reserved"/"Not available",
   aldri gjestedata, og utelater bookingene til kanalen som henter lenken
   (`exclude_channel`) for å unngå ekko.
4. **Channex** (når slått på): webhooken `/api/channels/channex/webhook`
   bruker hendelsen kun som signal og henter revisjonsfeeden for eiendommen,
   lagrer, og acker først etter lagring (Channex fjerner gjestedata etter ack).
   Etter hver endring pushes tilgjengelighet og priser for de neste 540 dagene.

## Miljøvariabler

| Variabel | Bruk |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Synken skriver med service_role |
| `CRON_SECRET` | Kreves som `Authorization: Bearer …` på `/api/channels/sync` |
| `ICAL_UID_DOMAIN` | Domenet i eksporterte UID-er (standard `fjordly.no`) |
| `CHANNEX_ENABLED` | `true` slår på Channex. Av som standard |
| `CHANNEX_API_KEY` | API-nøkkel fra Channex |
| `CHANNEX_ENV` | `staging` (standard) eller `production` |
| `CHANNEX_WEBHOOK_SECRET` | Legges som egendefinert header `x-fjordly-secret` på webhooken i Channex |

## Cron

Kjør synken hvert 10.–15. minutt. På Vercel Pro:

```json
{ "crons": [{ "path": "/api/channels/sync", "schedule": "*/15 * * * *" }] }
```

Vercel Hobby tillater bare daglig cron. Alternativ: Supabase `pg_cron` +
`pg_net` som kaller endepunktet med `CRON_SECRET`.

## Slå på Channex

1. Lag (gratis) konto på staging.channex.io, sett `CHANNEX_ENABLED=true`,
   `CHANNEX_ENV=staging` og nøkkelen, og test.
2. Fyll `channex_property_id`, `channex_room_type_id` og
   `channex_rate_plan_id` på koblingen for hver enhet.
3. Når første betalende kunde er på plass: produksjonsavtale med Channex,
   `CHANNEX_ENV=production`.

## Ikke bekreftet mot Channex ennå

Produksjons-URL (`https://app.channex.io/api/v1`), feltnavn i webhook-body og
sideparameter i revisjonsfeeden er hentet fra dokumentasjonen, men ikke
testet mot staging. Test dette før kunder kobles på.

## Tester

`npm test` kjører alle tester (parser, eksport, trygg henting, synkmotor,
konflikter, ARI, Channex-klient og webhook).
