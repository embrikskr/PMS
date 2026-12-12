# Sikkerhetskopi og gjenoppretting

Alt som lagres i tjenesten ligger i Supabase-databasen (Postgres) og i Supabase Storage (bilder).
Personvernerklæringen og databehandleravtalen lover **daglige sikkerhetskopier av databasen hos
databaseleverandøren**. Det er bare sant når produksjonsprosjektet står på Pro-planen eller høyere.
De lover ingen oppetid, ingen gjenopprettingstid og ingen Point-in-Time Recovery.

## Hva Supabase tar selv

| Plan | Automatisk backup | Merknad |
| --- | --- | --- |
| Free | Ingen automatiske backups du kan gjenopprette fra | Kan ikke brukes til produksjon med kundedata |
| Pro | Daglig backup av databasen | Per i dag 7 dagers historikk |
| Team / Enterprise | Daglig backup | Lengre historikk |

Tallene kan endre seg. **Embrik: bekreft i Supabase-dashbordet** (Database → Backups) at
produksjonsprosjektet står på Pro, at det ligger daglige backups der, og hvor mange dager som vises.
Stemmer det ikke, må teksten i `/personvern` og `/databehandleravtale` rettes.

Viktig å vite:

- Daglige backups dekker **databasen**, ikke filene i Storage (bare metadata om dem). Bilder må
  eventuelt kopieres ut separat.
- Med daglig backup kan du miste inntil ett døgn med data. Trenger du mindre, slå på PITR.
- Gjenoppretting fra dashbordet legger databasen tilbake til tidspunktet for backupen og gir nedetid
  mens den pågår.

## Point-in-Time Recovery (PITR)

PITR lar deg gjenopprette til et valgt tidspunkt (ned til sekunder) i stedet for siste døgnbackup.
Det er et betalt tillegg på Pro-planen og oppover, og krever minst «Small» compute.

1. Supabase-dashbordet → prosjektet → Project Settings → Add-ons.
2. Velg Point in Time Recovery og hvor mange dager historikk du vil ha (7 dager holder til vanlig).
3. Sjekk under Database → Backups → Point in Time at det er aktivt.

Når PITR er på, erstatter det de daglige backupene. Anbefalt før første bedriftskunde.

## Manuell kopi med pg_dump

Ta en egen kopi før større endringer (migrasjoner, opprydding), og jevnlig til et sted utenfor
Supabase. Tilkoblingsstrengen finner du under Project Settings → Database → Connection string
(bruk «Session pooler» eller direkte tilkobling, ikke «Transaction pooler»).

```bash
# Hele databasen i komprimert format
pg_dump "postgresql://postgres.<prosjekt-ref>:<passord>@<vert>:5432/postgres" \
  --format=custom --no-owner --no-privileges \
  --file "backup-$(date +%F).dump"

# Gjenopprett til en TOM testdatabase (aldri rett inn i produksjon)
pg_restore --dbname "postgresql://...testprosjekt..." --no-owner --no-privileges --clean --if-exists backup-2026-12-12.dump
```

Med Supabase CLI kan du i stedet bruke `supabase db dump --db-url "<tilkoblingsstreng>" -f schema.sql`
og `supabase db dump --db-url "<tilkoblingsstreng>" --data-only -f data.sql`.

Dumpfilen inneholder persondata om gjester. Lagre den kryptert, bare der få har tilgang, og slett
gamle kopier (behold for eksempel de siste 30 dagene). Legg aldri dumpfiler i git.

## Rutine

- **Daglig (automatisk):** Supabase-backup. Ingenting å gjøre, men se punktet under.
- **Månedlig:** åpne Database → Backups og se at det ligger en backup fra siste døgn.
- **Før hver produksjonsmigrasjon:** ta en manuell `pg_dump`.
- **Hvert kvartal: test gjenoppretting.**
  1. Lag et eget testprosjekt i Supabase (eller en lokal Postgres).
  2. Gjenopprett siste `pg_dump` dit med `pg_restore`.
  3. Kontroller at tabellene har rader (for eksempel `select count(*) from bookings;`) og at en
     kjent booking finnes.
  4. Start appen mot testprosjektet og logg inn.
  5. Noter dato, hvor lang tid det tok og hva som eventuelt feilet. Slett testprosjektet etterpå.

En backup som aldri er testet, er ikke en backup.

## Anonymiserte gjester og gamle backups

Når en gjest anonymiseres (`/app/gjester/[id]`), ligger opplysningene fortsatt i eldre backups til
de overskrives. Gjenoppretter du fra en backup, må anonymiseringene som er gjort etter backupen,
kjøres på nytt. Loggen ligger i tabellen `gdpr_requests` (type `guest_erase`), så ta en kopi av den
før gjenoppretting:

```sql
select guest_id, created_at from gdpr_requests where kind = 'guest_erase' order by created_at;
```

## Ved et uhell

1. Stopp det som skriver feil data (ta ned cron-jobber eller appen om nødvendig).
2. Ta en `pg_dump` av databasen slik den er nå, før du gjenoppretter noe.
3. Gjenopprett fra dashbordet (Database → Backups), eller til et testprosjekt hvis du bare trenger
   enkelte rader tilbake.
4. Gjelder hendelsen persondata, skal berørte kunder varsles uten ugrunnet opphold
   (databehandleravtalen pkt. 11).
