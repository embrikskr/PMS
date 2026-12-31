# Polaris AI (AI)

AI-funksjonene i dashboardet kjører på Claude (Anthropic API) via ett endepunkt. Assistenten heter Polaris AI.

## Oppsett

1. Lag en API-nøkkel på https://console.anthropic.com
2. Legg den i `.env.local` (eller hos hostingleverandøren): `ANTHROPIC_API_KEY=...` (se `.env.example`)
3. `/app/ai` viser forbruk og om AI er satt opp.

Uten nøkkel svarer `POST /api/ai` med 503 `ai_not_configured`. Ekte brukere får da teksten «AI er ikke satt opp ennå», aldri et oppdiktet svar. Bare demo-organisasjonen (ingen database) får enkle eksempler, merket «Eksempel» og bygget på tallene som sendes inn.

## Tilgang, tak og måling

- `/api/ai` krever innlogget bruker i en organisasjon (401 ellers). Uten database finnes bare demo-organisasjonen: da er AI åpent, men begrenset per IP (`AI_DEMO_DAILY_LIMIT_PER_IP`, standard 20 per døgn, 0 stenger).
- Rate limit per bruker: `AI_RATE_LIMIT_PER_MIN` (standard 30).
- Hvert kall logges i `ai_usage` (organisasjon, oppgave, modell, tokens, kostnad). Månedlig tak per plan: Start 300, Proff 3000, Byrå 20 000 kall (`AI_MONTHLY_LIMIT_START/PROFF/BYRA`). Taket sjekkes i `run.ts` før hvert kall, så det gjelder også prising, automasjoner og halvautomatiske svar. Nådd tak gir 429 `quota_exceeded` med en vennlig melding.
- Feil rapporteres med `reportError` (area `ai`).

## Modell per oppgave

| Oppgaver | Modell | Miljøvariabel |
|---|---|---|
| `reply`, `translate`, `summary`, `brief`, `review`, automasjoner | `claude-haiku-5-5` | `AI_MODEL_FAST` |
| `chat` (spør om egne tall), `pricing`, `listing`, `website` | `claude-opus-5-5` | `AI_MODEL_SMART` (eller `AI_MODEL`) |

Én oppgave kan overstyres med `AI_MODEL_<OPPGAVE>`, f.eks. `AI_MODEL_REPLY`. Den faste delen av promptene (stemme og regler + oppgaven) ligger i `system` med `cache_control`, og data som varierer ligger i meldingen etterpå. Prompt-caching slår først inn når den faste delen er lang nok (ca. 512 tokens), så effekten er liten i dag.

## Regler mot oppdiktede fakta

`src/lib/ai/prompts.ts` forbyr å finne på koder, wifi, adresser, priser, klokkeslett og regler. Mangler noe, skal svaret si at verten bekrefter det. Tilgangsinfo sendes i en egen blokk der manglende verdier står som «ukjent». Dørkoden leses fra smartlås-laget for bookingen (`src/lib/inbox/door-code.ts`, bare lesing) og deles med AI-en bare for bekreftet booking nær innsjekk. Konteksten til «spør Polaris AI» bygges på serveren fra datalaget (`src/lib/ai/context.ts`): belegg og inntekt per måned og eiendom, uten gjestenavn. Klienten kan ikke sende egne tall.

## Morgenbrief

Lagres per organisasjon per dag (`ai_briefs`, eller minnet i demo) og lages maks én gang per dag. `POST /api/ai { task: "brief", refresh: true }` lager en ny og teller mot kvoten.

## API

`POST /api/ai` med `{ task, input, stream?, refresh? }` → `{ text, data? }`. `GET /api/ai` → `{ configured, demo, plan, usage, quota }`.

| task | input (viktigste felt) | data |
|---|---|---|
| `reply` | `guestName, guestLanguage, propertyName, message, history[], booking, propertyFacts, access{doorCode, wifiName, wifiPassword, instructions}` | `language, needsHost, confidence, topic, reason` |
| `summary` | `booking, guest, messages[]` | `highlights[], openQuestions[]` |
| `pricing` | `propertyName, city, date, currentRate, occupancyNext30, leadTimeDays?, minRate?, maxRate?` (bare egne data: ingen markedstall) | `rate, min, max, confidence, recommendation, reasoning` |
| `listing` | `property, language?, tone?, channel?` | `title, summary, highlights[]` |
| `review` | `guestName, rating, text, language` | `sentiment, issues[]` |
| `brief` | `arrivals, departures, unread, tasks, occupancy` (antall) | `generatedAt, cached` |
| `chat` | `question, history[]` (konteksten hentes på serveren) | – |
| `translate` | `text, to, from?` | `to` |

Feilkoder: 400 `invalid_input`/`unknown_task`, 401 `unauthorized`, 413, 422 `ai_refused`, 429 `rate_limited`/`quota_exceeded`, 502 `upstream_error`, 503 `ai_not_configured`.

## Kode

- `src/app/api/ai/route.ts` – endepunktet (innlogging, rate limit, brief-lager, kontekst, feilhåndtering)
- `src/lib/ai/tasks.ts` – alle oppgavene med input-skjema og prompt
- `src/lib/ai/models.ts` – modell per oppgave og priser
- `src/lib/ai/quota.ts` – tak per plan, demo-grense, telling
- `src/lib/ai/brief-cache.ts` – én brief per dag
- `src/lib/ai/run.ts` – kall mot Claude: tekst, strukturert (zod) og strømming. Sjekker kvote og måler forbruk
- `src/lib/ai/auth.ts` – `getAiCaller()`, `systemCaller()` for bakgrunnsjobber
- `src/lib/app/ai-client.ts` – klienten (`askAi`, `useAi`)

Prisforslag holdes innenfor vertens min/maks og 0,5–2x nåpris.

## Prisoptimalisering

Regelmotor (`src/lib/pricing/engine.ts`) + valgfri AI-justering (`src/lib/pricing/ai.ts`).

Regler per enhet (`pricing_settings.rules`): grunnpris, helgetillegg, egne sesonger, nordiske høytider (påske, vinterferie, fellesferie, 17. mai, jul/nyttår m.fl., med ulike standarder for hytte og by), siste-liten-rabatt, tillegg langt frem i tid, beleggsjustering mot mål, rabatt og lavere minimum netter for hull mellom bookinger, avrunding. Høytidene merkes som «helligdag» eller «skoleferie» (beregnet i `holidays.ts`). Arrangementer finnes bare når verten legger dem inn selv (`pricing_events`, skjema på prissiden). AI kan justere enkeltdatoer innenfor ±`aiMaxAdjustPct` og vertens min/maks, men får bare de samme dataene som regelmotoren (eget belegg, bookingtakt, hull, helligdager/skoleferier, vertens arrangementer): ingen markedsdata, konkurrentpriser eller arrangementskalender (`ai-context.ts`).

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/pricing/settings?unitId\|propertyId` | Les/lagre regler. `mode`: `off`, `suggest` (forslag godkjennes manuelt) eller `auto` |
| `POST /api/pricing/run` `{unitId\|propertyId, days?, useAi?}` | Regn ut forslag, lagres som ventende |
| `GET /api/pricing/suggestions?unitId\|propertyId` | Ventende forslag |
| `POST /api/pricing/apply` `{unitId\|propertyId, dates \| "all"}` | Skriv til `unit_calendar` og push til kanalene |
| `POST /api/pricing/reject` | Avvis forslag |
| `POST /api/pricing/preview` | Regn ut uten å lagre (demomodus, "hva om") |
| `GET/POST /api/cron/pricing` | Daglig: kjør og bruk priser for enheter med `mode = auto` |

## Hva AI får gjøre (nivå per tema)

Kunden velger selv på `/app/ai/niva`, for alle eiendommer eller med egne valg per eiendom. Reglene ligger i `src/lib/autopilot/topics.ts` og `policy.ts`.

- `autopilot_settings.mode` er hovedbryteren (også i innboksen): `off` = AI lager ikke noe selv, `draft` = bare forslag, `auto` = temaene avgjør.
- `autopilot_settings.topics` har nivå per tema: `off`, `draft` eller `auto`. Temaer: wifi, parking, checkin, checkout, directions, equipment, rules, area. Tomt = som før (de fem første sendes selv på `auto`, resten er forslag).
- `other` (klager, skader, refusjon, rabatt, datoendring, tidlig innsjekk, sen utsjekk og alt ukjent) kan **aldri** bli `auto`. I tillegg stopper `isSensitive()` svar når meldingen har ord som tyder på dette, uansett hva AI-en mener temaet er.
- Et svar sendes bare selv når svaret står i dataene, bookingen er bekreftet, sikkerheten er høy, svaret ikke trenger verten, dagsgrensen ikke er nådd og det ikke er stille timer.
- Er temaet av, huskes meldingen i `conversations.ai_skipped_message_id`, så den ikke koster et AI-kall hver kjøring.

Renhold (`autopilot_settings.cleaning`, `src/lib/staff/coordination.ts`):

- `questions`: svar på spørsmål fra vaskeappen. Forslag, eller sendes selv når AI er sikker. Forsinkelse, sykdom, skade og alt usikkert går til utleier.
- `remind`: påminnelse på e-post når oppdraget ikke er startet, én per oppdrag per dag.
- `delay`: utleier varsles når vasken ikke er ferdig i tide.

Alt ligger i `cleaning_messages` og vises på `/app/oppgaver?vis=meldinger`. Påminnelser og varsler kjøres av `/api/ops/cron`.

**Før deploy:** kjør `supabase/migrations/20261231120000_ai_levels.sql`. Koden leser de nye kolonnene, så automatiske svar stopper hvis den mangler.

Svar lagres i `messages` med `sender_type = 'ai'`, `ai_generated = true` og status `draft`, `queued` eller `scheduled`. Cron-jobben sender køede svar (`deliverDueReplies`) via innboks-laget, og sjekker rett før sending at temaet (`messages.ai_topic`) fortsatt står på «sender selv» og at ingen har skrevet i samtalen i mellomtiden. Ellers blir svaret et utkast.

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/autopilot/settings[?propertyId]` | Les/lagre, for én (`propertyId`) eller flere (`propertyIds`). `inherit: true` fjerner egne valg. Felt som mangler, endres ikke |
| `POST /api/autopilot/reply` `{conversationId, mode?: "draft"\|"auto"}` | AI-svar med fakta fra booking og eiendom |
| `GET/POST /api/cron/autopilot` | Hvert 2.–5. min: lag svar på ubesvarte meldinger og send køede svar |

Cron-endepunktene krever `Authorization: Bearer $CRON_SECRET` og `SUPABASE_SERVICE_ROLE_KEY`.
