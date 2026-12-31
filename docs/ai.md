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

Regler per enhet (`pricing_settings.rules`, i dashbordet også `org.settings.pricing_rules[eiendom]`): grunnpris, min/maks, helgetillegg, egne sesonger, nordiske høytider (påske, vinterferie, fellesferie, 17. mai, jul/nyttår m.fl., med ulike standarder for hytte og by), siste-liten-rabatt, tillegg langt frem i tid, beleggsjustering mot mål, rabatt og lavere minimum netter for hull mellom bookinger, maks endring per kjøring, områdets sesong (`area`), valgt SSB-region (`areaRegion`), avrunding. Arrangementer verten legger inn selv ligger i `pricing_events`.

### Områdedata (`src/lib/pricing/market/`)

- **SSB tabell 14176** (gratis, åpent API, ingen nøkkel): rombelegg og pris per rom på hoteller per reiselivsregion og måned. Stedet kobles til region i `regions.ts` (eller verten velger selv). Motoren regner en månedsindeks (belegg delt på årssnitt, glidende mellom månedene) og justerer prisen med `area.strengthPct` % av avviket, maks ±`area.maxAdjustPct` %. Vertens egne sesonger går foran. Svarer ikke SSB, brukes et lagret utdrag for noen regioner (`ssb-snapshot.ts`, merket «lagret utdrag» i dashbordet). Bare Norge; Sverige/Danmark/Finland får ingen områdejustering ennå.
- **Ticketmaster Discovery API** (gratis nøkkel, 5000 kall per døgn): arrangementer innen 30 km (eller i byen når eiendommen mangler koordinater) de neste 120 dagene. Nøkkel i `TICKETMASTER_API_KEY`. Arrangementene går til AI-en per natt; verten kan også gjøre dem om til egne arrangementer (+15 %) med ett klikk. Lokale arrangementer som selges andre steder kommer ikke med.
- Uten markedskilde har vi ingen priser eller belegg fra andre korttidsutleiere. AI-en får beskjed om aldri å anta det (`ai-context.ts`).

### Hytter på skidestinasjoner

- **Skisesong** (`market/ski.ts`): 16 destinasjoner med åpning og stenging for 2026/27. Andre år bruker samme datoer og merkes som anslag, så **oppdater datoene hver høst**. Med markedstall eller SSB-tall brukes sesongen bare til å stoppe vinterpåslag når heisene er stengt. Uten slike tall gir den `ski.seasonPct`. Verten kan velge destinasjon selv (`rules.skiDestination`).
- **Vinterferier i nabolandene** (`winter-breaks.ts`): Danmark uke 7–8, Sverige uke 7–10, Nederland etter offisielle datoer for 2027 og 2028. Gjelder bare skidestinasjoner (`rules.foreignBreaks`). Høyeste påslag av norsk ferie og naboland gjelder, de legges ikke sammen.
- **Sammenlignbare boliger** (`market/comps.ts`, `market/airroi.ts`): gruppe = destinasjon + type + soverom (1, 2, 3, 4, 5+). Medianpris per måned fra AirROI brukes som sesongkurve i stedet for hotellbelegget (`rules.comps`). Rekkefølge: egne sesonger, lignende boliger, SSB, skisesong.
  - Nøkkel: `AIRROI_API_KEY`, pluss migrasjonen `20261231120000_market_comps.sql`. Uten nøkkel: ingen markedstall for kunder. Demoen viser oppdiktede tall merket «Eksempeltall».
  - Pris 31.12.2026: ca. 0,51 dollar per gruppe per henting. Grupper deles av alle kunder og hentes hver 25. dag.
  - Vilkår (airroi.com/tos, 31.12.2026): vi viser bare samletall, oppgir kilden og sier at det er anslag, lagrer i maks 30 dager og trener ingen modeller. Gratis bruk i egne produkter gjelder under 1 million dollar i årlig datarelatert omsetning. **Avklar skriftlig** at prisverktøyet ikke regnes som et konkurrerende produkt (5.4 ii), siden AirROI også selger dynamisk prising.
  - **Må bekreftes med nøkkel:** at `listing_type` heter «Entire cabin» for hytter, at `native` gir NOK, og hvor mange boliger hver gruppe har. Under 10 gir ingen tall.

### AI-ens nettsøk (`market/research.ts`, `market/research-run.ts`)

Claude søker på nettet (`web_search`) etter arrangementer det neste halvåret og priser på utleieboliger, per sted. Søket går i `/api/cron/pricing-research`; prisjobben og prissiden leser bare det som er lagret i `area_research` (migrasjon `20261231140000`). Alle boliger på samme sted deler søk. Bare stedsnavn og datoer sendes ut.

- **Kontroll:** hvert funn må ha en kildehenvisning fra API-et. En pris må stå i sitatet fra kilden, ellers forkastes den. Et arrangement der datoen ikke står i sitatet vises, men brukes ikke.
- **Sperrede sider:** Airbnb (vilkår 11.1), Booking.com (A15.2) og Finn.no (punkt 6) forbyr automatisk innhenting (lest 31.12.2026). De og andre annonse- og samlesider ligger i `BLOCKED_DOMAINS`, sperres i søket og siles bort igjen i koden. **Ikke fjern dem uten skriftlig avtale.** Vilkårene til hvert lokale nettsted er ikke lest; vi lagrer bare navn, pris og lenke.
- **Bruk:** arrangementene går til AI-en sammen med Ticketmaster. Prisene går bare med når minst tre boliger av omtrent samme størrelse er funnet hos minst to utleiere. Endringer holdes innenfor `aiMaxAdjustPct` og minste- og makspris. `rules.webSearch` slår det av.
- **Hva det gir:** en prøve for hånd for Trysil 31.12.2026 ga gode treff på arrangementer, men bare to utleiere med lesbare priser. Prisene er ofte «fra»-priser uten dato. Prisnivå for like boliger bør komme fra AirROI.
- **Kostnad:** 0,01 dollar per søk, høyst fem søk per gang, pluss tokens. Virkelig kostnad lagres i `area_research.cost_usd`.
- **Ikke prøvd mot ekte API ennå** (ingen nøkkel i byggemiljøet). Demoen viser funn for Trysil som er lest for hånd.

**Nattjobben** (`runAutoPricing`) priser seks enheter om gangen, eldste kjøring først. Etter 170 sekunder får resten regelpriser uten AI, og etter 250 sekunder stopper den, så ingen kjøring brytes av grensen på 300 sekunder.

**Minimum netter** (`rules.minStay`): høysesong (høytid/egen sesong ≥ +15 % eller områdeindeks ≥ `highSeasonIndex`) gir `highSeasonNights`, helgenetter `weekendNights`, nær ankomst (`lastMinuteDays`) slippes kravet til `lastMinuteNights`, og hull får minimum lik hullet. Foreslås bare når det avviker fra det som står i kalenderen.

**Felles regelsett** (`src/lib/pricing/rule-sets.ts`): `org.settings.pricing_rule_sets` deler prosentene og reglene; `pricing_rules[eiendom] = { setId, overrides }` holder unntakene. Kronebeløpene (grunnpris, minste- og makspris) er alltid per eiendom. Når et sett endres, skrives de gjeldende reglene til `pricing_settings` for alle eiendommene som følger det.

**Prislogg** (`price_changes`, migrasjon `20261214100000_price_changes.sql`): én rad per natt som fikk ny pris eller nytt minimum, med begrunnelse og kilde (`manual`, `auto`, `cron`).

**Hjelp med grunnpris** (`src/lib/pricing/base-price.ts`): snittpris per natt fra egne bookinger siste 12 måneder med områdets sesong trukket ut, justert for belegg mot målet (maks ±15 %). Krever minst 20 netter. SSB-hotellprisen vises bare som sammenligning.

**Minimum netter** (`rules.minStay`): høysesong (høytid/egen sesong ≥ +15 % eller områdeindeks ≥ `highSeasonIndex`) gir `highSeasonNights`, helgenetter `weekendNights`, nær ankomst (`lastMinuteDays`) slippes kravet til `lastMinuteNights`, og hull får minimum lik hullet. Foreslås bare når det avviker fra det som står i kalenderen.

**Felles regelsett** (`src/lib/pricing/rule-sets.ts`): `org.settings.pricing_rule_sets` deler prosentene og reglene; `pricing_rules[eiendom] = { setId, overrides }` holder unntakene. Kronebeløpene (grunnpris, minste- og makspris) er alltid per eiendom. Når et sett endres, skrives de gjeldende reglene til `pricing_settings` for alle eiendommene som følger det.

**Prislogg** (`price_changes`, migrasjon `20261214100000_price_changes.sql`): én rad per natt som fikk ny pris eller nytt minimum, med begrunnelse og kilde (`manual`, `auto`, `cron`).

**Hjelp med grunnpris** (`src/lib/pricing/base-price.ts`): snittpris per natt fra egne bookinger siste 12 måneder med områdets sesong trukket ut, justert for belegg mot målet (maks ±15 %). Krever minst 20 netter. SSB-hotellprisen vises bare som sammenligning.

**Automatisk prising** (`pricing_settings.mode = auto`, standard): prisjobben endrer prisene selv hver natt, innenfor vertens minste- og makspris og maks endring per kjøring (`maxChangePct`). Verten blir fortalt etterpå («Jeg har endret prisen …») og kan beholde, angre eller sette egen pris. En pris verten setter selv låses (`org.settings.pricing_locks`) og røres ikke av automatikken. `suggest` = bare forslag. Prisene skrives til `unit_calendar` og gjelder straks på egen bookingside; Airbnb/Booking.com får dem først når Channex er på (iCal sender ikke priser).

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/pricing/settings?unitId\|propertyId` | Les/lagre regler. `mode`: `off`, `suggest` (forslag godkjennes manuelt) eller `auto` |
| `POST /api/pricing/run` `{unitId\|propertyId, days?, useAi?}` | Regn ut forslag, lagres som ventende |
| `GET /api/pricing/suggestions?unitId\|propertyId` | Ventende forslag |
| `POST /api/pricing/apply` `{unitId\|propertyId, dates \| "all"}` | Skriv til `unit_calendar` og push til kanalene |
| `POST /api/pricing/reject` | Avvis forslag |
| `POST /api/pricing/preview` | Regn ut uten å lagre (demomodus, "hva om") |
| `GET/POST /api/cron/pricing-research` | Daglig før prisjobben: AI-ens nettsøk per sted |
| `GET/POST /api/cron/pricing` | Daglig: kjør og bruk priser for enheter med `mode = auto` |

## AI-nivå for gjestesvar

Det finnes to nivåer. Helautomatikk finnes ikke.

- **Forslag** (`autopilot_settings.mode` `off` eller `draft`): Polaris AI lager utkast. Ingenting sendes til gjesten uten at verten trykker send.
- **Halvautomatisk** (`mode = auto`): Polaris AI sender selv bare svar på enkle, forhåndsgodkjente spørsmålstyper (wifi, parkering, innsjekk, utsjekk, veibeskrivelse), og bare når svaret står i dataene, bookingen er bekreftet, sikkerheten er høy, svaret ikke trenger verten, dagsgrensen ikke er nådd og det ikke er stille timer. Alt annet blir utkast. Reglene ligger i `src/lib/autopilot/policy.ts` (`decide`, `SEMI_AUTO_RULES`) og vises på `/app/ai`.

Innstillinger i `autopilot_settings`: én rad for organisasjonen (`property_id` null) og valgfri overstyring per eiendom. Bryteren `conversations.ai_autopilot` kan ikke lenger overstyre nivået.

Svar lagres i `messages` med `sender_type = 'ai'`, `ai_generated = true` og status `draft`, `queued` eller `scheduled`. Cron-jobben sender køede svar (`deliverDueReplies`) via innboks-laget, og sjekker rett før sending at nivået fortsatt er Halvautomatisk og at ingen har skrevet i samtalen i mellomtiden. Ellers blir svaret et utkast.

| Endepunkt | Hva |
|---|---|
| `GET/PUT /api/autopilot/settings[?propertyId]` | Les/lagre (`{propertyId, inherit: true}` fjerner overstyring) |
| `POST /api/autopilot/reply` `{conversationId, mode?: "draft"\|"auto"}` | AI-svar med fakta fra booking og eiendom |
| `GET/POST /api/cron/autopilot` | Hvert 2.–5. min: lag svar på ubesvarte meldinger og send køede svar |

Cron-endepunktene krever `Authorization: Bearer $CRON_SECRET` og `SUPABASE_SERVICE_ROLE_KEY`.
