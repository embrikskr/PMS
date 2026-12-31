# Åpent API for kunder

Kunden kobler eget system til Northguest med en nøkkel. Dokumentasjonen til kundens utviklere ligger på `/utviklere` (engelsk, ikke i menyen eller i søk) og som OpenAPI på `/api/v1/openapi.json`. Begge lages av `src/lib/api/routes.ts` og `schemas.ts`, så de følger koden.

## Ta i bruk

1. Kjør migrasjonen `supabase/migrations/20261231130000_public_api.sql`.
2. Sett opp cron for `/api/cron/webhooks` hvert minutt (se `docs/drift.md`). Uten den sendes ingen webhooks. Selve API-et virker uten.
3. Kunden (eier eller administrator) lager nøkkel under Innstillinger → API.

## Slik henger det sammen

| Del | Fil |
| --- | --- |
| Inngang: nøkkel, kvote, tilgang, validering, idempotens | `src/lib/api/router.ts` |
| Tabell over alle kall | `src/lib/api/routes.ts` |
| Selve kallene | `src/lib/api/resources.ts` |
| Hva som sendes ut | `src/lib/api/serialize.ts` |
| Webhooks: kø, signatur, utsending | `src/lib/api/webhooks/` |
| Dashbordet | `src/app/(app)/app/innstillinger/api/` |

- **Bare egne data:** API-et bruker service role og går dermed utenom RLS. Derfor må hvert oppslag avgrenses med organisasjonen fra nøkkelen. Bruk hjelperne i `src/lib/api/db.ts`, og legg nye kall inn i testen «slipper aldri en kunde inn til en annen kundes data».
- **Hendelser** lages av triggere i databasen, så endringer fra dashbordet, kanalsynk og direktebooking også varsles. Kunder uten nøkkel og webhook får ingen rader.
- **Webhooks har aldri persondata.** Kunden henter gjesten med nøkkelen sin.
- **Ikke med i API-et:** wifi-passord, adkomstinfo, dørkoder, meldinger, betalinger og eieroppgjør.
- **Avbestilling via API refunderer ikke gjesten.** Det står i dokumentasjonen.
- **Kanalbookinger** (Airbnb, Booking.com osv.) kan ikke endres eller avbestilles, samme regel som i dashbordet.
- **Flere enheter per eiendom:** kalender og nye bookinger gjelder den første enheten, som i dashbordet.

## Teste

- `npx vitest run src/lib/api` – uten database.
- `POSTGREST=/sti/til/postgrest bash supabase/tests/api-e2e.sh` – hele API-et mot en ekte Postgres.
