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

## Kanalsiden (`/app/kanaler`)

Verten gjør alt selv, per eiendom:

- **Koble til kalender**: velg eiendom og kanal (Airbnb, Booking.com, Vrbo,
  annen), lim inn kanalens iCal-adresse. Adressen valideres på serveren,
  kalenderen hentes med en gang, og verten får svar («Fant 12 opphold»). Går
  hentingen galt, lagres ingenting.
- **Status per kalender**: sist synket, antall kommende opphold og sperringer,
  OK eller feil med lesbar melding. Ingenting vises som tilkoblet uten at det er det.
- **Eksport**: hver eiendom har en hemmelig adresse (`/api/ical/<token>.ics`)
  som limes inn hos kanalene, så de sperrer datoer som er opptatt hos oss.
  «Lag ny adresse» trekker den gamle tilbake med en gang.
- **Synk nå** per kalender og for alle. **Fjern** tar også ut kommende opphold
  og sperringer som kom fra den kalenderen (historikk og egne bookinger røres ikke).
- **Dobbeltbooking** vises øverst med de to oppholdene, datoer, kilder og hva
  verten bør gjøre.

Bare eier og admin kan koble til, fjerne og bytte adresse (sjekkes i
`kanaler/actions.ts`). Andre roller ser status, men ikke adressene.

I demomodus (uten Supabase) ligger alt i minnet (`demo-store.ts`), og
importerte opphold skrives inn i demodataene dashbordet leser. To
eksempelkalendere merket «Eksempel (demo)» hentes fra minnet, ikke fra nettet.
En ekte offentlig iCal-adresse kan limes inn og hentes på ordentlig også i demo.

## Slik flyter det

1. **Import.** For hver kobling hentes kalenderen (se «Trygg henting»),
   tolkes, og sammenlignes med forrige import i `channel_external_events`.
   Nye hendelser blir rader i `bookings` (`source = ical`, `external_ref =
   ical:<kobling>:<UID>`), endrede oppdateres, og kommende som har forsvunnet
   avlyses. Idempotent på UID. Opphold som er over avlyses aldri, egne
   bookinger røres aldri, og hvis en kalender plutselig er tom mens vi hadde 3+
   kommende opphold, avlyser vi ingenting og logger en advarsel.
   Dashbordet leser de samme `bookings`-radene, så importerte opphold og
   sperringer vises i kalenderen og sperrer for direktebooking.
2. **Tolkning.** Airbnb «Reserved» er booking, «Airbnb (Not available)» er
   sperring. Booking.com skriver «CLOSED - Not available» for både bookinger og
   stengte datoer, så de regnes som bookinger. Heldagsdatoer er halvåpne
   (DTEND er utsjekksdagen). Tidspunkt i UTC (`…Z`) regnes om til
   `Europe/Oslo`; lokal tid og TZID brukes som de står.
3. **Konflikter.** Etter hver synk regnes overlapp for enheten ut på nytt
   (`booking_conflicts`, åpen/løst). `double_booking` er to opphold som
   overlapper. `possible_echo` er to reservasjoner med nøyaktig samme datoer
   fra ulike kanaler (kan være samme opphold vist to ganger). Sperringer som
   kanalen selv har lagt (importert `block`) er aldri konflikt: Airbnb sperrer
   dager for forberedelse, kort varsel og datoer langt frem. En sperring verten
   har lagt hos oss, som en kanal likevel har booket over, er konflikt.
4. **Varsler.** Nye konflikter gir én e-post til organisasjonens eier(e)
   (`sendEmail`, tag `double-booking`); `booking_conflicts.notified_at` hindrer
   gjentak. Feiler sendingen, prøves det igjen ved neste synk. En kalender som
   har feilet tre ganger på rad gir én e-post (tag `calendar-sync-failed`) og
   én `reportError` (area `channels`); telleren nullstilles når den virker igjen.
   `listOpenConflicts(orgId)` fra `src/lib/channels` gir åpne konflikter til
   oversikten.
5. **Eksport.** Kalenderen viser bare «Reserved»/«Not available», aldri
   gjestedata. Eiendommens adresse tar med alt som opptar enheten. (Eldre
   lenker knyttet til en kobling utelater den kanalens egne bookinger.)
6. **Synklogg.** `channel_sync_runs` får en rad når en synk ga endringer,
   advarsel eller feil (ikke hvert tiende minutt uten endring). Cron rydder
   rader eldre enn 30 dager.
7. **Channex** (når slått på): webhooken `/api/channels/channex/webhook`
   bruker hendelsen kun som signal og henter revisjonsfeeden for eiendommen,
   lagrer, og acker først etter lagring (Channex fjerner gjestedata etter ack).
   Etter hver endring pushes tilgjengelighet og priser for de neste 540 dagene.

## Trygg henting (SSRF)

Adressene limes inn av brukere, så `ical/fetch.ts` stoler ikke på dem:

- Bare `https://` (og `webcal://`, som betyr https). Ingen egne porter,
  ingen brukernavn/passord i lenken.
- Interne navn (`localhost`, `.local`, `.internal`, navn uten punktum) og
  private, loopback-, link-local- og metadata-adresser avvises, også IPv6 og
  IPv4 pakket inn i IPv6.
- Adressen sjekkes etter DNS-oppslag, på hvert hopp i en omdirigering (maks
  fem), og én gang til i selve tilkoblingen (eget DNS-oppslag i
  `createGuardedFetch`, uten gjenbruk av forbindelser), så et navn ikke kan
  peke utover ved validering og innover ved henting.
- 15 s tidsavbrudd, maks 5 MB, og innholdet må inneholde `BEGIN:VCALENDAR`.
- ETag / If-Modified-Since sendes med, så uendrede kalendere svarer 304.

## Miljøvariabler

| Variabel | Bruk |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Synken skriver med service_role |
| `CRON_SECRET` | Kreves som `Authorization: Bearer …` på `/api/channels/sync` |
| `NEXT_PUBLIC_SITE_URL` | Lenken til kanalsiden i varsel-e-post |
| `RESEND_API_KEY` eller `POSTMARK_SERVER_TOKEN`, `EMAIL_FROM` | Varsler om dobbeltbooking (uten nøkkel havner de i demo-utboksen) |
| `ALERT_EMAIL` | Reserve-mottaker hvis organisasjonen ikke har en eier med e-post |
| `ICAL_UID_DOMAIN` | Domenet i eksporterte UID-er (standard `northguest.com`) |
| `CHANNEX_ENABLED` | `true` slår på Channex. Av som standard |
| `CHANNEX_API_KEY` | API-nøkkel fra Channex |
| `CHANNEX_ENV` | `staging` (standard) eller `production` |
| `CHANNEX_WEBHOOK_SECRET` | Legges som egendefinert header `x-fjordly-secret` på webhooken i Channex |

Migrasjoner: `20261212100000_channels.sql` og `20261213070000_channels_ui.sql`.

## Automatisk synk hvert 10. minutt

`/api/channels/sync` (GET eller POST, `Authorization: Bearer $CRON_SECRET`)
synker alle aktive koblinger, fire om gangen, med 15 s tidsavbrudd per
kalender. En kalender som feiler stopper ikke de andre.

Det ligger **ikke** noen `vercel.json` i repoet: Vercel Hobby tillater bare
daglige cron-jobber, og en hyppigere plan der gjør at deploy feiler. Velg én
av disse:

### A. Supabase `pg_cron` + `pg_net` (virker på alle Vercel-planer)

Kjør dette én gang i Supabase SQL Editor. Bytt ut `<APP_URL>` (f.eks.
`app.northguest.com`) og `<CRON_SECRET>` (samme verdi som i Vercel). Dette er et
eksempel, ikke en migrasjon, fordi hemmeligheten ikke skal i repoet.

```sql
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'kanalsynk-hvert-10-min',
--   '*/10 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://<APP_URL>/api/channels/sync',
--     headers := jsonb_build_object(
--       'Authorization', 'Bearer <CRON_SECRET>',
--       'Content-Type', 'application/json'
--     ),
--     body := '{}'::jsonb,
--     timeout_milliseconds := 55000
--   );
--   $$
-- );
--
-- Sjekk at den kjører og hva appen svarte:
-- select status, start_time from cron.job_run_details order by start_time desc limit 5;
-- select status_code, content from net._http_response order by created desc limit 5;
--
-- Stoppe den:
-- select cron.unschedule('kanalsynk-hvert-10-min');
```

(Fjern `-- ` foran linjene før du kjører.) Svaret skal ha `status_code` 200
og en JSON med `connections`, `failed`, `created` osv. 401 betyr at
`CRON_SECRET` ikke stemmer med det som står i Vercel.

### B. Vercel Cron (krever Pro)

Legg denne i `vercel.json` i roten **bare** hvis prosjektet er på Pro. Vercel
sender `CRON_SECRET` som Bearer-token av seg selv når variabelen er satt.

```json
{ "crons": [{ "path": "/api/channels/sync", "schedule": "*/10 * * * *" }] }
```

Alle cron-jobbene i appen samlet (én SQL-snutt): se `docs/drift.md`.

### Reserve: «lat» synk

`syncIfStale(orgId)` (fra `src/lib/channels`) starter en synk i bakgrunnen
for organisasjonen hvis en kalender ikke er forsøkt synket på 15 minutter.
Den er billig (sjekker høyst én gang i minuttet per organisasjon), venter
ikke på synken og kaster aldri. Kanalsiden kaller den ved hver visning.
Dette er en reserve for når noen er inne i appen, ikke en erstatning for
cron: uten cron synkes ingenting når ingen er logget inn.

Kanalsiden viser «sist synket for X min siden» per kalender og en advarsel
når ingenting er synket på over 30 minutter.

## Slå på Channex

Kanalsiden viser «Direkte kanalkobling (Channex): kommer snart» til
`CHANNEX_ENABLED=true` og `CHANNEX_API_KEY` er satt. Da brukes adapteren i
`channex/` som før.

1. Lag (gratis) konto på staging.channex.io, sett `CHANNEX_ENABLED=true`,
   `CHANNEX_ENV=staging`, `CHANNEX_API_KEY` og `CHANNEX_WEBHOOK_SECRET`, og test.
2. Opprett eiendom, romtype og rateplan i Channex, og legg inn en rad i
   `channel_connections` per enhet med `provider = 'channex'` og
   `channex_property_id`, `channex_room_type_id`, `channex_rate_plan_id`.
   (Det finnes ikke skjema for dette i appen ennå.)
3. Sett opp webhook i Channex mot `/api/channels/channex/webhook` med header
   `x-fjordly-secret`.
4. Når første betalende kunde er på plass: produksjonsavtale med Channex,
   `CHANNEX_ENV=production`.

## Ikke bekreftet mot Channex ennå

Produksjons-URL (`https://app.channex.io/api/v1`), feltnavn i webhook-body og
sideparameter i revisjonsfeeden er hentet fra dokumentasjonen, men ikke
testet mot staging. Test dette før kunder kobles på.

## Tester

`npx vitest run src/lib/channels` kjører parser (Airbnb, Booking.com, Vrbo,
heldager, tidssoner), eksport, SSRF-vern og transport, synkmotor (idempotent
import, endring, fjerning), konflikter, varsler (én gang), demomodus, ARI,
Channex-klient og webhook.

## Sperrede dager og slettede gjester

Dager verten har sperret manuelt i kalenderen (`unit_calendar.closed`) eksporteres som opptatte perioder i iCal-lenken og sendes som ikke ledige til Channex, sammen med bookingene. Sperringer som er importert fra en kanal lagres som opphold med kanalen på og utelates fra den samme kanalens eksport, så de kommer aldri i retur. Er gjesten på en booking anonymisert (`guests.anonymized_at`), fyller ikke kanalsynken navn, e-post, notat eller rådata inn igjen.
