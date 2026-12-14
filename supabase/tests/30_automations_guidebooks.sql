-- Automasjoner og gjesteguide: RLS, tellere, dedupe og offentlig oppslag. Kjøres etter 10_rls.sql.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;
reset role;

-- Som Anne (eier)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.automations (organization_id, name, trigger, actions)
select id, 'Velkomst', '{"type":"booking_created"}', '[{"type":"send_message","medium":"channel","body":"Hei"}]'
from public.organizations where name = 'Fjellhytter AS';
select pg_temp.assert((select count(*) from public.automations) = 1, 'Anne ser automasjonen');

insert into public.guidebooks (organization_id, property_id, title, sections)
select organization_id, id, 'Velkommen til Geilo', '[{"id":"s1","kind":"welcome","title":"Hei","body":"Velkommen"}]' from public.properties where name = 'Hytta på Geilo';
select pg_temp.assert((select guidebook->'sections'->0->>'title' from public.properties where name = 'Hytta på Geilo') = 'Hei', 'guiden synkes til properties.guidebook');

-- Kjørelogg kan ikke skrives av vanlige brukere (bare service_role / cron)
do $$ begin
  insert into public.automation_runs (organization_id, automation_id, automation_name, dedupe_key, status, due_at)
  select organization_id, id, name, 'x', 'success', now() from public.automations;
  raise exception 'TEST FEILET: bruker kunne skrive kjørelogg';
exception when insufficient_privilege then null;
end $$;

-- Som Bjørn: ser ingenting
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select pg_temp.assert((select count(*) from public.automations) = 0, 'Bjørn ser ikke Annes automasjoner');
select pg_temp.assert((select count(*) from public.guidebooks) = 0, 'Bjørn ser ikke Annes guide');
reset role;

-- Cron (service_role): dedupe og teller
insert into public.automation_runs (organization_id, automation_id, automation_name, dedupe_key, status, due_at)
select organization_id, id, name, 'k1', 'success', now() from public.automations;
insert into public.automation_runs (organization_id, automation_id, automation_name, dedupe_key, status, due_at)
select organization_id, id, name, 'k1', 'success', now() from public.automations
on conflict (organization_id, dedupe_key) do nothing;
select pg_temp.assert((select run_count from public.automations) = 1, 'teller og dedupe');

-- Slå av og på: active_since flyttes
update public.automations set active_since = now() - interval '10 days', enabled = false;
update public.automations set enabled = true;
select pg_temp.assert((select active_since > now() - interval '1 minute' from public.automations), 'active_since ved påslag');

-- Offentlig oppslag: bare publisert
select share_token as tok from public.guidebooks \gset
set role anon;
select pg_temp.assert(public.get_published_guidebook(:'tok') is null, 'upublisert guide er skjult');
reset role;
update public.guidebooks set published = true;
set role anon;
select pg_temp.assert(public.get_published_guidebook(:'tok') ->> 'title' = 'Velkommen til Geilo', 'publisert guide er åpen');
select pg_temp.assert(public.get_published_guidebook('feil') is null, 'ukjent token');
reset role;
select pg_temp.assert((select view_count from public.guidebooks) = 1, 'visninger telles');

-- Dørkode og Wi-Fi-passord deles ikke offentlig (bare på gjestens personlige lenke via serveren)
update public.guidebooks set facts = '{"wifiName":"Hytte","wifiPassword":"hemmelig","doorCode":"1234"}'::jsonb;
set role anon;
select pg_temp.assert(not ((public.get_published_guidebook(:'tok') -> 'facts') ? 'doorCode'), 'dørkode er aldri offentlig');
select pg_temp.assert(not ((public.get_published_guidebook(:'tok') -> 'facts') ? 'wifiPassword'), 'wifi-passord skjult som standard');
select pg_temp.assert(public.get_published_guidebook(:'tok') -> 'facts' ->> 'wifiName' = 'Hytte', 'wifi-navn vises');
select pg_temp.assert(public.get_published_guidebook(:'tok') ? 'organization_id', 'org-id følger med');
reset role;
update public.guidebooks set facts = facts || '{"wifiVisibility":"always"}'::jsonb;
set role anon;
select pg_temp.assert(public.get_published_guidebook(:'tok') -> 'facts' ->> 'wifiPassword' = 'hemmelig', 'wifi-passord når verten vil');
select pg_temp.assert(not ((public.get_published_guidebook(:'tok') -> 'facts') ? 'doorCode'), 'dørkode fortsatt skjult');
reset role;
select 'Automasjon/guide-tester OK';
