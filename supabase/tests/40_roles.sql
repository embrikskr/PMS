-- Rolletester (20261213030000_roles_rls.sql): vasker og personale ser ikke gjeste-/betalingsdata,
-- eier ser fortsatt alt. Bygger på Anne (eier), Carl (vasker) og «Hytta på Geilo» fra 10_rls.sql.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

-- ---------- Oppsett som service_role (ingen innlogget bruker) ----------
reset role;
select set_config('request.jwt.claim.sub', '', false);
select set_config('test.org', (select id::text from public.organizations where name = 'Fjellhytter AS'), false);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000d', 'siri@example.no', '{"full_name":"Siri Stab"}'),
  ('00000000-0000-0000-0000-00000000000e', 'mona@example.no', '{"full_name":"Mona Leder"}'),
  ('00000000-0000-0000-0000-00000000000f', 'vera@example.no', '{"full_name":"Vera Vask"}');
insert into public.organization_members (organization_id, user_id, role) values
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-00000000000d', 'staff'),
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-00000000000e', 'manager'),
  (current_setting('test.org')::uuid, '00000000-0000-0000-0000-00000000000f', 'cleaner');

insert into public.payments (organization_id, booking_id, property_id, currency, amount_minor, description, guest_name, stay, quote)
select b.organization_id, b.id, b.property_id, 'NOK', 850000, 'Hytta på Geilo', 'Ola Nordmann', '{}'::jsonb, '{}'::jsonb
from public.bookings b where b.organization_id = current_setting('test.org')::uuid;
insert into public.subscriptions (organization_id) values (current_setting('test.org')::uuid) on conflict do nothing;
insert into public.pricing_settings (unit_id, organization_id)
select id, organization_id from public.units where organization_id = current_setting('test.org')::uuid on conflict do nothing;
insert into public.channel_connections (organization_id, property_id, unit_id, provider, channel, ical_import_url)
select organization_id, property_id, id, 'ical', 'airbnb', 'https://example.com/hemmelig.ics'
from public.units where organization_id = current_setting('test.org')::uuid;
-- En oppgave til, uten tildeling og på en annen eiendom: Carl skal ikke se den eller eiendommen.
insert into public.properties (organization_id, name, status, access_instructions)
values (current_setting('test.org')::uuid, 'Naustet', 'active', 'Nøkkelboks 4321');
insert into public.tasks (organization_id, property_id, title)
select organization_id, id, 'Vask Naustet' from public.properties where name = 'Naustet';
update public.tasks set status = 'todo' where assigned_to = '00000000-0000-0000-0000-00000000000c';

-- Tabeller en vasker aldri skal få rader fra. Alle merket «seeded» har rader i Annes org.
create temp table sensitive (tbl text primary key, seeded boolean not null default false);
grant select on sensitive to authenticated;
insert into sensitive (tbl, seeded) values
  ('guests', true), ('bookings', true), ('booking_overview', true), ('conversations', true), ('messages', true),
  ('payments', true), ('subscriptions', true), ('owners', true), ('owner_agreements', true),
  ('owner_statements', true), ('expenses', true), ('accounting_settings', true), ('rate_plans', true),
  ('pricing_settings', true), ('channel_connections', true), ('activity_log', true),
  ('organization_invitations', true),
  ('payment_accounts', false), ('payment_events', false), ('invoices', false), ('invoice_lines', false),
  ('refunds', false), ('billing_offers', false), ('quote_requests', false), ('accounting_exports', false),
  ('unit_calendar', false), ('price_suggestions', false), ('autopilot_settings', false), ('cleaning_messages', false),
  ('channel_external_events', false), ('ical_export_tokens', false), ('channel_sync_runs', false),
  ('booking_conflicts', false), ('inbox_routes', false), ('message_templates', false), ('reviews', false),
  ('api_keys', false), ('webhook_endpoints', false), ('ai_usage', false), ('automations', false),
  ('automation_runs', false), ('guidebooks', false), ('smart_locks', false), ('lock_access_codes', false),
  ('lock_settings', false), ('guest_verifications', false), ('id_settings', false), ('cabin_settings', false),
  ('addons', false), ('addon_orders', false), ('meter_readings', false), ('wood_log', false);

do $$
declare r record; n bigint;
begin
  for r in select tbl from sensitive where seeded loop
    execute format('select count(*) from public.%I where organization_id = %L', r.tbl, current_setting('test.org')) into n;
    if n = 0 then raise exception 'TEST FEILET: testdata mangler i % (testen ville vært tom)', r.tbl; end if;
  end loop;
end $$;

create or replace function pg_temp.assert_sees_nothing(who text) returns void language plpgsql as $$
declare r record; n bigint;
begin
  for r in select tbl from sensitive loop
    execute format('select count(*) from public.%I', r.tbl) into n;
    if n <> 0 then raise exception 'TEST FEILET: % leser % rad(er) fra %', who, n, r.tbl; end if;
  end loop;
end $$;

-- ---------- Carl (vasker med én tildelt oppgave) ----------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select pg_temp.assert_sees_nothing('vasker');
select pg_temp.assert((select count(*) from public.tasks) = 1, 'vasker ser bare egen oppgave');
select pg_temp.assert((select array_agg(name) from public.properties) = array['Hytta på Geilo'], 'vasker ser bare eiendommen med egen oppgave');
select pg_temp.assert((select count(*) from public.units) = 1, 'vasker ser bare enheten på egen eiendom');
select pg_temp.assert((select count(*) from public.organizations) = 1, 'vasker ser organisasjonsnavnet');
select pg_temp.assert((select count(*) from public.organization_members) = 1, 'vasker ser bare eget medlemskap');
select pg_temp.assert((select count(*) from public.profiles) = 1, 'vasker ser bare egen profil');
select pg_temp.assert((select count(*) from public.property_monthly_stats where revenue > 0) = 0, 'vasker ser ikke inntekt i statistikken');

-- Oppholdsdata uten navn og beløp
select pg_temp.assert((select count(*) from public.my_task_stays()) = 1, 'vasker får oppholdet bak egen oppgave');
select pg_temp.assert(
  (select array_agg(c order by c) from jsonb_object_keys((select to_jsonb(s) from public.my_task_stays() s limit 1)) c)
  = array['adults','arrival_time','booking_id','booking_status','check_in','check_out','children','departure_time','infants','pets','property_id','task_id'],
  'my_task_stays gir bare datoer, tider og antall');

-- Kan fullføre og krysse av, men ikke omtildele, flytte eller endre pris
update public.tasks set status = 'in_progress', checklist = '[{"label":"Støvsuge","done":true}]'::jsonb;
select pg_temp.assert((select status from public.tasks) = 'in_progress', 'vasker oppdaterer status på egen oppgave');
do $$ begin
  update public.tasks set assigned_to = '00000000-0000-0000-0000-00000000000f';
  raise exception 'TEST FEILET: vasker omtildelte oppgaven';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update public.tasks set cost = 99999;
  raise exception 'TEST FEILET: vasker endret kostnad';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update public.tasks set property_id = (select id from public.properties limit 1), title = 'Annet';
  raise exception 'TEST FEILET: vasker endret tittel';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into public.tasks (organization_id, title) values (current_setting('test.org')::uuid, 'Egen oppgave');
  raise exception 'TEST FEILET: vasker opprettet oppgave';
exception when insufficient_privilege then null; end $$;

-- Rapport på egen oppgave er lov, på andres ikke
insert into public.task_reports (task_id, organization_id, started_at)
select id, organization_id, now() from public.tasks;
select pg_temp.assert((select count(*) from public.task_reports) = 1, 'vasker rapporterer på egen oppgave');
reset role;
select set_config('test.other_task', (select id::text from public.tasks where title = 'Vask Naustet'), false);
set role authenticated;
do $$ begin
  insert into public.task_reports (task_id, organization_id) values (current_setting('test.other_task')::uuid, current_setting('test.org')::uuid);
  raise exception 'TEST FEILET: vasker rapporterte på andres oppgave';
exception when insufficient_privilege then null; end $$;

-- Ingen skriving i innstillinger, betaling, team eller kanaler
update public.organizations set name = 'Hacket';
update public.bookings set total_amount = 1;
update public.payments set amount_minor = 1;
update public.channel_connections set enabled = false;
update public.organization_members set role = 'admin';
do $$ begin
  insert into public.guests (organization_id, first_name) values (current_setting('test.org')::uuid, 'Falsk');
  raise exception 'TEST FEILET: vasker opprettet gjest';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into public.organization_invitations (organization_id, email, role) values (current_setting('test.org')::uuid, 'x@example.no', 'admin');
  raise exception 'TEST FEILET: vasker inviterte';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into public.quote_requests (organization_id) values (current_setting('test.org')::uuid);
  raise exception 'TEST FEILET: vasker ba om tilbud';
exception when insufficient_privilege or not_null_violation then null; end $$;

-- Oppgavebilder: bare under egen oppgave
select pg_temp.assert(public.can_access_task_photo(current_setting('test.org') || '/' || (select id from public.tasks) || '/a.jpg'), 'vasker når bilder på egen oppgave');
select pg_temp.assert(not public.can_access_task_photo(current_setting('test.org') || '/' || current_setting('test.other_task') || '/a.jpg'), 'vasker når ikke bilder på andres oppgave');
select pg_temp.assert(not public.can_access_task_photo('tull/sti'), 'ugyldig sti gir bare nei');

reset role;
select pg_temp.assert((select name from public.organizations where id = current_setting('test.org')::uuid) = 'Fjellhytter AS', 'org uendret av vasker');
select pg_temp.assert((select total_amount from public.bookings where organization_id = current_setting('test.org')::uuid) = 8500, 'booking uendret av vasker');
select pg_temp.assert((select amount_minor from public.payments where organization_id = current_setting('test.org')::uuid) = 850000, 'betaling uendret av vasker');
select pg_temp.assert((select enabled from public.channel_connections where organization_id = current_setting('test.org')::uuid), 'kanal uendret av vasker');
select pg_temp.assert((select role from public.organization_members where user_id = '00000000-0000-0000-0000-00000000000c') = 'cleaner', 'rolle uendret av vasker');

-- ---------- Vera (vasker uten oppgaver) ser ingenting utover organisasjonsnavnet ----------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select pg_temp.assert_sees_nothing('vasker uten oppgaver');
select pg_temp.assert((select count(*) from public.tasks) = 0, 'Vera ser ingen oppgaver');
select pg_temp.assert((select count(*) from public.properties) = 0, 'Vera ser ingen eiendommer');
select pg_temp.assert((select count(*) from public.my_task_stays()) = 0, 'Vera får ingen opphold');
select pg_temp.assert((select count(*) from public.task_reports) = 0, 'Vera ser ikke Carls rapport');

-- ---------- Siri (personale): drift ja, penger og oppsett nei ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select pg_temp.assert((select count(*) from public.bookings) = 1, 'personale ser bookinger');
select pg_temp.assert((select count(*) from public.guests) = 1, 'personale ser gjester');
select pg_temp.assert((select count(*) from public.messages) = 1, 'personale ser meldinger');
select pg_temp.assert((select count(*) from public.tasks) = 2, 'personale ser alle oppgaver');
select pg_temp.assert((select count(*) from public.properties) = 2, 'personale ser alle eiendommer');
select pg_temp.assert((select count(*) from public.organization_members) >= 5, 'personale ser teamet');
select pg_temp.assert((select count(*) from public.payments) = 0, 'personale ser ikke betalinger');
select pg_temp.assert((select count(*) from public.subscriptions) = 0, 'personale ser ikke abonnement');
select pg_temp.assert((select count(*) from public.owners) = 0, 'personale ser ikke eiere (kontonummer)');
select pg_temp.assert((select count(*) from public.owner_statements) = 0, 'personale ser ikke eieroppgjør');
select pg_temp.assert((select count(*) from public.expenses) = 0, 'personale ser ikke utlegg');
select pg_temp.assert((select count(*) from public.pricing_settings) = 0, 'personale ser ikke prisoppsett');
select pg_temp.assert((select count(*) from public.channel_connections) = 0, 'personale ser ikke kanaloppsett');
update public.organizations set name = 'Hacket';
update public.organization_members set role = 'admin' where user_id = auth.uid();

-- ---------- Mona (leder): drift og økonomi, ikke abonnement eller team ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select pg_temp.assert((select count(*) from public.payments) = 1, 'leder ser betalinger');
select pg_temp.assert((select count(*) from public.owners) = 2, 'leder ser eiere');
select pg_temp.assert((select count(*) from public.channel_connections) = 1, 'leder ser kanaloppsett');
select pg_temp.assert((select count(*) from public.subscriptions) = 0, 'leder ser ikke abonnement');
select pg_temp.assert((select count(*) from public.organization_invitations) = 0, 'leder ser ikke invitasjoner');
update public.organizations set name = 'Hacket';
update public.organization_members set role = 'owner' where user_id = auth.uid();
do $$ begin
  insert into public.organization_members (organization_id, user_id, role)
  values (current_setting('test.org')::uuid, '00000000-0000-0000-0000-00000000000b', 'admin');
  raise exception 'TEST FEILET: leder la til medlem';
exception when insufficient_privilege then null; end $$;

-- ---------- Anne (eier) ser og styrer fortsatt alt ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select pg_temp.assert((select name from public.organizations) = 'Fjellhytter AS', 'ingen begrenset rolle fikk endret org');
select pg_temp.assert((select count(*) from public.organization_members where role in ('owner','admin')) = 1, 'ingen ga seg selv høyere rolle');
do $$
declare r record; n bigint;
begin
  for r in select tbl from sensitive where seeded loop
    execute format('select count(*) from public.%I', r.tbl) into n;
    if n = 0 then raise exception 'TEST FEILET: eier ser ikke lenger %', r.tbl; end if;
  end loop;
end $$;
select pg_temp.assert((select count(*) from public.booking_overview where guest_name = 'Ola Nordmann') = 1, 'eier ser gjestenavn i oversikten');
select pg_temp.assert((select count(*) from public.tasks) = 2, 'eier ser alle oppgaver');
select pg_temp.assert((select count(*) from public.task_reports) = 1, 'eier ser vaskerens rapport');
update public.tasks set assigned_to = '00000000-0000-0000-0000-00000000000f' where title = 'Vask Naustet';
select pg_temp.assert((select count(*) from public.tasks where assigned_to = '00000000-0000-0000-0000-00000000000f') = 1, 'eier tildeler oppgave');
update public.organizations set phone = '+4722000000';
select pg_temp.assert((select phone from public.organizations) = '+4722000000', 'eier endrer organisasjonen');
update public.organization_members set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000e';

-- Admin kan ikke degradere eieren
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
select pg_temp.assert((select count(*) from public.subscriptions) = 1, 'admin ser abonnement');
update public.organization_members set role = 'cleaner' where user_id = '00000000-0000-0000-0000-00000000000a';
reset role;
select pg_temp.assert((select role from public.organization_members where user_id = '00000000-0000-0000-0000-00000000000a') = 'owner', 'admin fikk ikke degradert eieren');

-- ---------- Vakt mot nye tabeller som åpner for alle medlemmer ----------
-- En lesepolicy som bare krever is_org_member() gir også vaskere tilgang. Nye tabeller skal bruke
-- is_staff()/can_manage()/is_org_admin(). Er medlemslesing riktig, legg tabellen til i lista her.
do $$
declare bad text;
begin
  select string_agg(schemaname || '.' || tablename || ' («' || policyname || '»)', ', ') into bad
    from pg_policies
   where schemaname in ('public', 'storage') and cmd in ('SELECT', 'ALL')
     and (qual ilike '%is_org_member(%' or qual ilike '%user_org_ids(%' or qual = 'true')
     and tablename not in ('organizations', 'tasks', 'notifications')
     -- property-photos er en offentlig bøtte (bildene vises på bookingsiden)
     and policyname <> 'medlemmer leser eiendomsbilder';
  if bad is not null then
    raise exception 'TEST FEILET: lesepolicy som slipper inn alle medlemmer (også vaskere): %', bad;
  end if;
end $$;

select set_config('request.jwt.claim.sub', '', false);
select 'Rolletester OK';
