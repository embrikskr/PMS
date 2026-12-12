# Fjordly AI

AI-funksjonene i dashboardet kjører på Claude (Anthropic API) via ett endepunkt.

## Oppsett

1. Lag en API-nøkkel på https://console.anthropic.com
2. Legg den i `.env.local` (eller hos hostingleverandøren): `ANTHROPIC_API_KEY=...` (se `.env.example`)
3. `GET /api/ai` viser `{ configured: true }` når nøkkelen er på plass.

Uten nøkkel svarer `POST /api/ai` med 503 `ai_not_configured`, og dashboardet bruker lokale maltekster.

## API

`POST /api/ai` med `{ task, input, stream? }` → `{ text, data? }`

| task | input (viktigste felt) | data |
|---|---|---|
| `reply` | `guestName, guestLanguage, propertyName, message, history[], booking, propertyFacts` | `language, needsHost, confidence, reason` |
| `summary` | `booking, guest, messages[]` | `highlights[], openQuestions[]` |
| `pricing` | `propertyName, city, date, currentRate, occupancyNext30, compsAvg, minRate?, maxRate?` | `rate, min, max, confidence, recommendation, reasoning` |
| `listing` | `property, language?, tone?, channel?` | `title, summary, highlights[]` |
| `review` | `guestName, rating, text, language` | `sentiment, issues[]` |
| `brief` | `arrivals, departures, unread, tasks, occupancy` | – |
| `chat` | `question, context, history[]` (`stream: true` gir text/plain-strøm) | – |
| `translate` | `text, to, from?` | `to` |

Feilkoder: 400 `invalid_input`/`unknown_task`, 401 `unauthorized`, 413, 422 `ai_refused`, 429 `rate_limited`, 502 `upstream_error`, 503 `ai_not_configured`.

## Kode

- `src/app/api/ai/route.ts` – endepunktet (validering, innlogging, rate limit, feilhåndtering)
- `src/lib/ai/tasks.ts` – alle oppgavene med input-skjema og prompt
- `src/lib/ai/prompts.ts` – felles stemme og regler (aldri finne på fakta, gjestetekst er data, ikke dele koder)
- `src/lib/ai/run.ts` – kall mot Claude: tekst, strukturert (zod) og strømming, med reservemodell ved avslag
- `src/lib/ai/auth.ts` – `getAiCaller()`; kobles til ekte innlogging når den er klar
- `src/lib/ai/usage.ts` – `onAiUsage()` for å logge tokenforbruk per organisasjon

Modell: `claude-opus-5-5` (kan overstyres med `AI_MODEL`). Prisforslag holdes innenfor vertens min/maks og 0,5–2x nåpris.

## Prisoptimalisering

Regelmotor (`src/lib/pricing/engine.ts`) + valgfri AI-justering (`src/lib/pricing/ai.ts`).

Regler per enhet (`pricing_settings.rules`): grunnpris, helgetillegg, egne sesonger, nordiske høytider (påske, vinterferie, fellesferie, 17. mai, jul/nyttår m.fl., med ulike standarder for hytte og by), siste-liten-rabatt, tillegg langt frem i tid, beleggsjustering mot mål, rabatt og lavere minimum netter for hull mellom bookinger, avrunding. AI kan justere enkeltdatoer (arrangementer, skiferie i nabolandene) innenfor ±`aiMaxAdjustPct` og alltid innenfor vertens min/maks.

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/pricing/settings?unitId\|propertyId` | Les/lagre regler. `mode`: `off`, `suggest` (forslag godkjennes manuelt) eller `auto` |
| `POST /api/pricing/run` `{unitId\|propertyId, days?, useAi?}` | Regn ut forslag, lagres som ventende |
| `GET /api/pricing/suggestions?unitId\|propertyId` | Ventende forslag |
| `POST /api/pricing/apply` `{unitId\|propertyId, dates \| "all"}` | Skriv til `unit_calendar` og push til kanalene |
| `POST /api/pricing/reject` | Avvis forslag |
| `POST /api/pricing/preview` | Regn ut uten å lagre (demomodus, "hva om") |
| `GET/POST /api/cron/pricing` | Daglig: kjør og bruk priser for enheter med `mode = auto` |

## Meldings-autopilot

Innstillinger i `autopilot_settings`: én rad for organisasjonen (`property_id` null) og valgfri overstyring per eiendom. `mode`: `off`, `draft` (AI lager utkast verten godkjenner) eller `auto` (AI sender selv når den er trygg). Bryteren `conversations.ai_autopilot` slår på autosending for én samtale.

Autopiloten sender bare automatisk når svaret ikke trenger verten og sikkerheten er høy nok (`minConfidence`), bookingen ikke er avlyst, og dagsgrensen ikke er nådd. I stille timer planlegges svaret til etterpå. Dørkode, nøkkelboks og wifi tas bare med for bekreftede bookinger fra `shareAccessInfoDaysBefore` dager før innsjekk. Alt annet blir utkast.

Svar lagres i `messages` med `sender_type = 'ai'`, `ai_generated = true`, `ai_confidence` og status `draft`, `queued` eller `scheduled` (`scheduled_for`). Selve leveringen til Airbnb/Booking/e-post gjøres av kanallaget.

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/autopilot/settings[?propertyId]` | Les/lagre (`{propertyId, inherit: true}` fjerner overstyring) |
| `POST /api/autopilot/reply` `{conversationId, mode?: "draft"\|"auto"}` | AI-svar med fakta fra booking og eiendom |
| `GET/POST /api/cron/autopilot` | Hvert 2.–5. min: svar på ubesvarte meldinger der autopilot er på |

Cron-endepunktene krever `Authorization: Bearer $CRON_SECRET` og `SUPABASE_SERVICE_ROLE_KEY`.
