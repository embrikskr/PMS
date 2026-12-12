# Automatisering og gjesteguide

## Automasjoner (`src/lib/automations`)

En automasjon er **trigger → betingelser → handlinger**.

| Del | Valg |
| --- | --- |
| Trigger (tid) | `check_in` / `check_out` med `offsetDays` (negativ = før) og valgfritt klokkeslett `at` i eiendommens tidssone |
| Trigger (hendelse) | `booking_created`, `inquiry_received`, `booking_cancelled`, `message_received`, `task_completed`, med valgfri `delayMinutes` |
| Betingelser | kanal, eiendom, netter, gjester, språk, land, gjenkommende gjest, totalbeløp, utestående, dager fra booking til innsjekk, ledige netter før/etter, meldingen inneholder, oppgavetype |
| Handlinger | `send_message` (kanal/e-post/SMS, AI-tilpasning, utkast til godkjenning), `create_task` (vask osv., fast renholder, frist relativt til inn/utsjekk), `notify` (app/SMS/e-post), `add_tag` |

Meldinger bruker variabler som `{{guest.first_name}}`, `{{booking.check_in}}`, `{{property.wifi_password}}` og
`{{property.guidebook_url}}` (full liste i `variables.ts`). Tre hentes først ved sending (`dynamic.ts`):
`{{property.door_code}}` (låsekode fra `src/lib/locks`; krever verten ID-sjekk først, kommer BankID-lenken i stedet),
`{{guest.verification_url}}` (ID-sjekk) og `{{booking.addon_url}}` (tilleggsbutikken). I forhåndsvisning vises plassholdere. Mangler en verdi for en booking, legges meldingen som
utkast i innboksen i stedet for å sendes. Ukjente variabler stopper kjøringen og vises i kjøreloggen.

### Kjøremodell

`/api/automations/cron` (GET/POST, `Authorization: Bearer $CRON_SECRET`) kjøres hvert 5.–15. minutt.
Den ser på hva som har skjedd og hva som har forfalt siden sist (24 t tilbake), for alle organisasjoner med
aktive automasjoner. Hver hendelse har en `dedupe_key` (unik i `automation_runs`), så kjøringen er idempotent
og trygg å kalle ofte. Andre deler av appen (kanalsynk, innboks, direktebooking) trenger derfor ikke kalle motoren.

- En automasjon fyrer bare for hendelser etter `active_since` (settes når den lages eller slås på igjen), så nye
  automasjoner sender ikke meldinger om gamle bookinger.
- Meldinger sendes via innboksen (`sendMessage` i `src/lib/inbox/server.ts`) med `senderType: "system"` og
  automasjonens valgte medium (`preferredMedium`; faller tilbake til innboksens valg om transporten ikke er satt opp).
  «Krev godkjenning» og meldinger med manglende variabler lagres som `draft` i innboksen. Uten
  `SUPABASE_SERVICE_ROLE_KEY` legges de i kø som `queued`. Feilet sending gir rød rad i kjøreloggen.
- Vaskeoppgaver lages ikke dobbelt hvis databasen allerede har laget en for bookingen (`auto_cleaning_tasks`).
- Varsler havner i `notifications` (bjella kan lese derfra).

Eksempel med Supabase pg_cron + pg_net:

```sql
select cron.schedule('fjordly-automations', '*/10 * * * *', $$
  select net.http_post(url := 'https://<domene>/api/automations/cron',
                       headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'))
$$);
```

Uten Supabase (demomodus) leser motoren fra det felles datalaget (`DemoRepo` i `src/lib/data`), og oppgaver og meldinger den lager havner der (synlige under Oppgaver og Innboks). Automasjoner, kjørelogg og guider ligger i minnet, seedet med oppskriftene og 14 dagers historikk. I live-modus leser motoren direkte fra Supabase (`supabase-live.ts`), fordi den trenger felt Repo ikke har (tidssone, booket/avbestilt-tidspunkt, fullført-tidspunkt).

### UI

- `/app/automatisering`: flyter med av/på, kommende utsendinger neste 7 dager, kjørelogg med «Kjør nå», meldingsmaler
  og «lag med vanlige ord» (Claude hvis `ANTHROPIC_API_KEY` finnes, ellers regelbasert tolkning).
- `/app/automatisering/ny` og `/app/automatisering/[id]`: byggeren, med forhåndsvisning mot ekte bookinger.

## Gjesteguide (`src/lib/guidebook`)

Én guide per eiendom i `guidebooks`, med fakta (Wi-Fi, tider, kontakt) og seksjoner (innsjekk, husregler,
parkering, utsjekk, tips med steder, nødnummer). Endringer speiles til `properties.guidebook`, som AI-svarene leser.

- Editor: `/app/guidebok` og `/app/guidebok/[propertyId]` (forhåndsvisning som mobil).
- Offentlig: `/guide/<share_token>`, uten innlogging, via `get_published_guidebook(token)` (security definer,
  bare publiserte guider). «Ny lenke» bytter token og gjør gamle lenker ugyldige.

## Miljøvariabler

| Navn | Bruk |
| --- | --- |
| `CRON_SECRET` | Kreves på `/api/automations/cron` (lokalt i demomodus kan den mangle) |
| `SUPABASE_SERVICE_ROLE_KEY` | Cron skriver kjørelogg, meldinger og oppgaver på tvers av organisasjoner |
| `NEXT_PUBLIC_SITE_URL` | Brukes i lenken `{{property.guidebook_url}}` |
| `ANTHROPIC_API_KEY` | Valgfri: AI-tilpasning av meldinger og «lag med vanlige ord» |
