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
