-- Runde 2: nye tabeller er stengt for vaskere, sperren mot dobbeltbooking virker, sletting av
-- gjestedata dekker direktebookinger, og nye organisasjoner får ingen prøveperiode.
-- Bygger på dataene fra 10_rls.sql og 40_roles.sql (Anne = eier, Siri = personale, Carl/Vera = vaskere).
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

reset role;
select set_config('request.jwt.claim.sub', '', false);
select set_config('test.org', (select id::text from public.organizations where name = 'Fjellhytter AS'), false);
select set_config('test.unit', (select u.id::text from public.units u join public.properties p on p.id = u.property_id
                                 where p.name = 'Hytta på Geilo' limit 1), false);
select set_config('test.prop', (select id::text from public.properties where name = 'Hytta på Geilo'), false);

-- ---------- Sperre mot dobbeltbooking ----------
-- 10_rls.sql la inn en kanalbooking (ical) fra dag +3 til +6 på enheten.
do $$ begin
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 4, current_date + 7, 'website', 'pending');
  raise exception 'TEST FEILET: direktebooking oppå en kanalbooking slapp inn';
exception when exclusion_violation then null; end $$;

-- To overlappende direktebookinger: den første går inn, den andre avvises.
insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 20, current_date + 23, 'website', 'pending');
do $$ begin
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 22, current_date + 25, 'website', 'pending');
  raise exception 'TEST FEILET: to overlappende direktebookinger slapp inn';
exception when exclusion_violation then null; end $$;
do $$ begin
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 21, current_date + 22, 'manual', 'confirmed');
  raise exception 'TEST FEILET: manuell booking oppå en direktebooking slapp inn';
exception when exclusion_violation then null; end $$;
-- Utsjekk og innsjekk samme dag er ikke overlapp.
insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 23, current_date + 25, 'website', 'confirmed');
-- Flytting inn i opptatte datoer avvises også.
do $$ begin
  update public.bookings set check_in = current_date + 21
   where unit_id = current_setting('test.unit')::uuid and check_in = current_date + 23;
  raise exception 'TEST FEILET: booking ble flyttet inn i opptatte datoer';
exception when exclusion_violation then null; end $$;
-- Kanalimport er fakta fra kanalen og slipper alltid inn.
insert into public.bookings (organization_id, unit_id, check_in, check_out, source, channel, status)
values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 21, current_date + 24, 'ical', 'airbnb', 'confirmed');
select pg_temp.assert((select count(*) from public.bookings where unit_id = current_setting('test.unit')::uuid
                        and check_in = current_date + 21 and source = 'ical') = 1, 'kanalimport slapp inn tross overlapp');
-- Betaling kommer: pending -> confirmed på samme netter går selv om kanalen har lagt seg oppå.
update public.bookings set status = 'confirmed'
 where unit_id = current_setting('test.unit')::uuid and check_in = current_date + 20 and source = 'website';

-- Et utløpt, ubetalt hold blokkerer ikke: det frigis når neste gjest reserverer.
with b as (
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 40, current_date + 43, 'website', 'pending')
  returning id, organization_id, property_id, check_in, check_out
)
insert into public.booking_holds (booking_id, booking_code, organization_id, property_id, site_slug, check_in, check_out,
                                  expires_at, guest_name, guest_email, guest_phone, ip_hash, terms_accepted_at, policy_id, portal_token)
select id, 'FJTEST1', organization_id, property_id, 'fjellhytter', check_in, check_out,
       now() - interval '1 minute', 'Kari Utløpt', 'kari@example.no', '+4790000000', 'iphash', now(), 'moderat', 'portal-token-utlopt-0000000001'
  from b;
insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 41, current_date + 44, 'website', 'pending');
select pg_temp.assert((select status from public.booking_holds where booking_code = 'FJTEST1') = 'expired', 'utløpt hold ble frigitt');
select pg_temp.assert((select b.status from public.bookings b join public.booking_holds h on h.booking_id = b.id
                        where h.booking_code = 'FJTEST1') = 'cancelled', 'bookingen bak utløpt hold ble kansellert');
-- Et hold som ikke er utløpt blokkerer.
with b as (
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 50, current_date + 53, 'website', 'pending')
  returning id, organization_id, property_id, check_in, check_out
)
insert into public.booking_holds (booking_id, booking_code, organization_id, property_id, site_slug, check_in, check_out,
                                  expires_at, guest_name, guest_email, terms_accepted_at, policy_id, portal_token)
select id, 'FJTEST2', organization_id, property_id, 'fjellhytter', check_in, check_out,
       now() + interval '15 minutes', 'Per Aktiv', 'per@example.no', now(), 'moderat', 'portal-token-aktiv-00000000002'
  from b;
do $$ begin
  insert into public.bookings (organization_id, unit_id, check_in, check_out, source, status)
  values (current_setting('test.org')::uuid, current_setting('test.unit')::uuid, current_date + 51, current_date + 52, 'website', 'pending');
  raise exception 'TEST FEILET: aktivt hold ble overkjørt';
exception when exclusion_violation then null; end $$;

-- ---------- Testdata i de nye tabellene ----------
insert into public.ai_briefs (organization_id, day, body) values (current_setting('test.org')::uuid, current_date, 'Ola Nordmann ankommer i dag');
insert into public.pricing_events (organization_id, name, starts_on, ends_on, adjust_pct)
values (current_setting('test.org')::uuid, 'Skarverennet', current_date + 30, current_date + 32, 25);
insert into public.site_domains (organization_id, domain, token)
values (current_setting('test.org')::uuid, 'fjellhytter.example', 'hemmelig-token-0123456789abcdef');
insert into public.cancellation_policy_settings (organization_id, policy_id) values (current_setting('test.org')::uuid, 'moderat');
insert into public.damage_protection_settings (organization_id, mode, deposit_minor) values (current_setting('test.org')::uuid, 'deposit', 300000);
insert into public.deposit_holds (organization_id, currency, amount_minor, guest_name, property_name, check_in, check_out, hold_on, release_on)
values (current_setting('test.org')::uuid, 'NOK', 300000, 'Ola Nordmann', 'Hytta på Geilo', current_date + 3, current_date + 6, current_date + 1, current_date + 9);
insert into public.cleaners (organization_id, name, email, token_hash) values (current_setting('test.org')::uuid, 'Vera Vask', 'vera@example.no', 'hash');
insert into public.property_cleaning (property_id, organization_id, door_code) values (current_setting('test.prop')::uuid, current_setting('test.org')::uuid, '1234');
insert into public.task_issues (organization_id, property_id, text) values (current_setting('test.org')::uuid, current_setting('test.prop')::uuid, 'Knust glass');
insert into public.task_photos (organization_id, task_id, path)
select organization_id, id, organization_id || '/' || id || '/a.jpg' from public.tasks where organization_id = current_setting('test.org')::uuid limit 1;
insert into public.cleaner_notifications (organization_id, cleaner_id, key, kind)
select organization_id, id, 'digest:2026-12-13', 'digest' from public.cleaners where organization_id = current_setting('test.org')::uuid;
insert into public.local_levy_rules (organization_id, name, municipality_code, value, valid_from)
values (current_setting('test.org')::uuid, 'Besøksbidrag', '3044', 3, current_date);
insert into public.conversation_summaries (conversation_id, organization_id, summary)
select id, organization_id, 'Ola spør om parkering' from public.conversations where organization_id = current_setting('test.org')::uuid limit 1;
insert into public.gdpr_requests (organization_id, kind) values (current_setting('test.org')::uuid, 'org_export');
insert into public.leads (kind, name, email) values ('kontakt', 'Nysgjerrig Vert', 'vert@example.no');

create temp table closed (tbl text primary key, staff_reads boolean not null);
grant select on closed to authenticated, anon;
insert into closed (tbl, staff_reads) values
  ('quick_replies', true), ('ai_briefs', true), ('pricing_events', true), ('conversation_summaries', true),
  ('task_issues', true), ('task_photos', true),
  ('site_domains', false), ('cancellation_policy_settings', false), ('damage_protection_settings', false),
  ('deposit_holds', false), ('booking_holds', false), ('cleaners', false), ('property_cleaning', false),
  ('cleaner_notifications', false), ('local_levy_rules', false), ('gdpr_requests', false), ('leads', false);

do $$
declare r record; n bigint;
begin
  for r in select tbl from closed loop
    execute format('select count(*) from public.%I', r.tbl) into n;
    if n = 0 then raise exception 'TEST FEILET: testdata mangler i % (testen ville vært tom)', r.tbl; end if;
    if not (select relrowsecurity from pg_class where oid = ('public.' || r.tbl)::regclass) then
      raise exception 'TEST FEILET: RLS er ikke slått på for %', r.tbl;
    end if;
  end loop;
end $$;

-- Alle tabeller i public skal ha RLS på.
select pg_temp.assert(
  (select string_agg(c.relname, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity) is null,
  'tabell i public uten RLS: ' || coalesce((select string_agg(c.relname, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), ''));

-- security definer-funksjoner skal ha fast search_path.
select pg_temp.assert(
  (select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) is null,
  'security definer uten search_path');

create or replace function pg_temp.assert_closed(who text, staff boolean) returns void language plpgsql as $$
declare r record; n bigint;
begin
  for r in select tbl, staff_reads from closed loop
    execute format('select count(*) from public.%I', r.tbl) into n;
    if staff and r.staff_reads then
      if n = 0 then raise exception 'TEST FEILET: % ser ikke %', who, r.tbl; end if;
    elsif n <> 0 then
      raise exception 'TEST FEILET: % leser % rad(er) fra %', who, n, r.tbl;
    end if;
  end loop;
end $$;

-- ---------- Vaskere (med og uten tildelt oppgave) ----------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select pg_temp.assert_closed('vasker med oppgave', false);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000f', false);
select pg_temp.assert_closed('vasker', false);
do $$ begin
  insert into public.ai_briefs (organization_id, day, body) values (current_setting('test.org')::uuid, current_date + 1, 'x');
  raise exception 'TEST FEILET: vasker skrev morgenbrief';
exception when insufficient_privilege then null; end $$;

-- ---------- Personale: innboks-/kalenderdata ja, betaling og oppsett nei ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
select pg_temp.assert_closed('personale', true);
do $$ begin
  insert into public.pricing_events (organization_id, name, starts_on, ends_on, adjust_pct)
  values (current_setting('test.org')::uuid, 'Eget', current_date, current_date, 10);
  raise exception 'TEST FEILET: personale opprettet prisarrangement';
exception when insufficient_privilege then null; end $$;

-- ---------- Uinnlogget ----------
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.assert_closed('uinnlogget', false);

-- ---------- Eier ser alt unntatt henvendelser til plattformen ----------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select pg_temp.assert((select count(*) from public.booking_holds) = 2, 'eier ser direktebookingene');
select pg_temp.assert((select count(*) from public.deposit_holds) = 1, 'eier ser depositum');
select pg_temp.assert((select count(*) from public.site_domains) = 1, 'eier ser domenet');
select pg_temp.assert((select count(*) from public.leads) = 0, 'eier ser ikke plattformens henvendelser');
do $$ begin
  update public.site_domains set status = 'verified';
  if found then raise exception 'TEST FEILET: eier verifiserte domenet selv'; end if;
end $$;
do $$ begin
  update public.booking_holds set status = 'confirmed', paid_minor = 100;
  if found then raise exception 'TEST FEILET: eier endret et hold direkte'; end if;
end $$;

-- ---------- Sletting av gjestedata dekker direktebookinger ----------
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into public.guests (organization_id, first_name, last_name, email)
values (current_setting('test.org')::uuid, 'Guri', 'Gammel', 'guri@example.no');
with b as (
  insert into public.bookings (organization_id, unit_id, guest_id, check_in, check_out, source, status)
  select current_setting('test.org')::uuid, current_setting('test.unit')::uuid, g.id, current_date - 30, current_date - 27, 'website', 'checked_out'
    from public.guests g where g.email = 'guri@example.no'
  returning id, organization_id, property_id, check_in, check_out
), h as (
  insert into public.booking_holds (booking_id, booking_code, organization_id, property_id, site_slug, check_in, check_out, status,
                                    expires_at, guest_name, guest_email, guest_phone, ip_hash, terms_accepted_at, policy_id, portal_token)
  select id, 'FJTEST3', organization_id, property_id, 'fjellhytter', check_in, check_out, 'confirmed',
         now() - interval '31 days', 'Guri Gammel', 'guri@example.no', '+4791111111', 'iphash-guri', now() - interval '31 days', 'moderat', 'portal-token-guri-000000000003'
    from b
)
insert into public.deposit_holds (organization_id, booking_id, currency, amount_minor, guest_name, property_name, check_in, check_out,
                                  hold_on, release_on, status, stripe_customer_id)
select organization_id, id, 'NOK', 100000, 'Guri Gammel', 'Hytta på Geilo', check_in, check_out, check_in - 2, check_out + 3, 'released', 'cus_test'
  from b;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false);
do $$ begin
  perform public.gdpr_anonymize_guest((select id from public.guests where email = 'guri@example.no'));
  raise exception 'TEST FEILET: personale slettet gjestedata';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select public.gdpr_anonymize_guest((select id from public.guests where email = 'guri@example.no')) is not null as anonymisert;
reset role;
select pg_temp.assert((select count(*) from public.guests where email = 'guri@example.no') = 0, 'gjestens e-post er fjernet');
select pg_temp.assert((select guest_name = 'Anonymisert gjest' and guest_email = '' and guest_phone is null and ip_hash is null
                              and portal_token <> 'portal-token-guri-000000000003'
                         from public.booking_holds where booking_code = 'FJTEST3'), 'holdet er anonymisert og portal-lenken er død');
select pg_temp.assert((select guest_name = 'Anonymisert gjest' and stripe_customer_id is null and amount_minor = 100000
                         from public.deposit_holds where status = 'released'), 'depositumet er anonymisert, beløpet står');

-- ---------- Ingen prøveperiode ----------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
select pg_temp.assert((select plan = 'trial' and trial_ends_at is null from public.create_organization('Ny Vert AS')),
  'ny organisasjon har ingen plan og ingen prøvedato');
reset role;
select pg_temp.assert((select column_default is null from information_schema.columns
                        where table_schema = 'public' and table_name = 'organizations' and column_name = 'trial_ends_at'),
  'trial_ends_at har ingen standardverdi');
insert into public.subscriptions (organization_id) select id from public.organizations where name = 'Ny Vert AS';
select pg_temp.assert((select s.status = 'incomplete' from public.subscriptions s join public.organizations o on o.id = s.organization_id
                        where o.name = 'Ny Vert AS'), 'ny abonnementsrad er ikke «trialing»');
select pg_temp.assert((select count(*) from public.quick_replies q join public.organizations o on o.id = q.organization_id
                        where o.name = 'Ny Vert AS') = 5, 'ny organisasjon får standard hurtigsvar');
do $$ begin
  insert into public.organizations (name, slug) values ('Reservert', 'admin');
  raise exception 'TEST FEILET: reservert underdomene slapp inn';
exception when check_violation then null; end $$;

select set_config('request.jwt.claim.sub', '', false);
select 'Runde 2-tester OK';
