-- Åpent API (20261231120000_public_api.sql): nøkler, kvote, hendelser, webhook-kø og hvem som får lese.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false);

insert into public.organizations (id, name, slug) values
  ('a0000000-0000-0000-0000-000000000001', 'API A', 'api-a'), ('a0000000-0000-0000-0000-000000000002', 'API B', 'api-b');
insert into public.properties (id, organization_id, name, status, base_price) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Hytte A', 'active', 1000);
select pg_temp.assert((select count(*) = 0 from public.api_events), 'ingen hendelser uten API-nøkkel eller webhook');

-- Nøkkel og kvote
insert into public.api_keys (organization_id, name, prefix, key_hash, scopes, rate_limit) values
  ('a0000000-0000-0000-0000-000000000001', 'A', 'ng_live_a', 'hash-a', '{bookings:read}', 2),
  ('a0000000-0000-0000-0000-000000000002', 'B', 'ng_live_b', 'hash-b', '{bookings:read}', 2);
select pg_temp.assert(public.api_authenticate('finnes-ikke') is null, 'ukjent nøkkel');
select pg_temp.assert((public.api_authenticate('hash-a') ->> 'organization_id') = 'a0000000-0000-0000-0000-000000000001', 'riktig organisasjon');
update public.api_keys set rate_count = 2, rate_window = date_trunc('minute', now()) where key_hash = 'hash-a';
select pg_temp.assert((public.api_authenticate('hash-a') ->> 'allowed') = 'false', 'over kvoten');
update public.api_keys set revoked_at = now() where key_hash = 'hash-b';
select pg_temp.assert(public.api_authenticate('hash-b') is null, 'tilbakekalt nøkkel');
update public.api_keys set revoked_at = null, expires_at = now() - interval '1 second' where key_hash = 'hash-b';
select pg_temp.assert(public.api_authenticate('hash-b') is null, 'utløpt nøkkel');

-- Hendelser: bare riktig webhook, bare valgte hendelser, ingen støy
insert into public.webhook_endpoints (id, organization_id, url, events) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'https://a.example/hook', '{*}'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'https://a.example/tasks', '{task.completed}'),
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'https://b.example/hook', '{*}');
insert into public.bookings (id, organization_id, property_id, unit_id, check_in, check_out)
  select 'd0000000-0000-0000-0000-000000000001', organization_id, property_id, id, '2027-03-01', '2027-03-04' from public.units
   where property_id = 'b0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 from public.api_events where type = 'booking.created'), 'booking.created');
select pg_temp.assert((select count(*) = 0 from public.webhook_deliveries where endpoint_id = 'c0000000-0000-0000-0000-000000000003'), 'org B får ingenting fra A');
update public.bookings set raw = '{"x":1}' where id = 'd0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 0 from public.api_events where type = 'booking.updated'), 'støy gir ingen hendelse');
update public.bookings set status = 'cancelled' where id = 'd0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 from public.api_events where type = 'booking.cancelled'), 'booking.cancelled');
insert into public.tasks (organization_id, property_id, title) values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Test');
update public.tasks set status = 'done' where title = 'Test' and organization_id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 from public.webhook_deliveries where endpoint_id = 'c0000000-0000-0000-0000-000000000002'), 'bare task.completed');

-- Kalender: én hendelse for mange netter, ingen når verdien er lik
insert into public.unit_calendar (unit_id, organization_id, date, price)
  select u.id, u.organization_id, d::date, 1500 from public.units u, generate_series('2027-04-01'::date, '2027-04-10', '1 day') d
   where u.property_id = 'b0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 and min(data ->> 'to') = '2027-04-10' from public.api_events where type = 'calendar.updated'), 'én kalenderhendelse');
update public.unit_calendar set price = 1500 where organization_id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 from public.api_events where type = 'calendar.updated'), 'lik pris gir ingen hendelse');

-- Kø: hver levering hentes bare én gang, feil gir nytt forsøk, og til slutt slås webhooken av
select pg_temp.assert((select count(*) from public.claim_webhook_deliveries(500)) = (select count(*) from public.webhook_deliveries), 'alle hentet');
select pg_temp.assert((select count(*) = 0 from public.claim_webhook_deliveries(500)), 'ingen hentes to ganger');
do $$
declare d uuid;
begin
  select id into d from public.webhook_deliveries where endpoint_id = 'c0000000-0000-0000-0000-000000000002';
  perform public.finish_webhook_delivery(d, false, 500, 'feil');
  perform pg_temp.assert((select status = 'pending' and next_attempt_at > now() from public.webhook_deliveries where id = d), 'nytt forsøk');
  for i in 2..8 loop
    update public.webhook_deliveries set next_attempt_at = now() where id = d;
    perform public.claim_webhook_deliveries(500);
    perform public.finish_webhook_delivery(d, false, 500, 'feil');
  end loop;
  perform pg_temp.assert((select status = 'failed' and attempts = 8 from public.webhook_deliveries where id = d), 'gir opp etter 8');
  perform pg_temp.assert((select not enabled from public.webhook_endpoints where id = 'c0000000-0000-0000-0000-000000000002'), 'webhook slått av');
end $$;

-- Innloggede brukere kan ikke kalle serverfunksjonene, og andre organisasjoner ser ingenting
select pg_temp.assert(not has_function_privilege('authenticated', 'public.api_authenticate(text)', 'execute')
  and not has_function_privilege('anon', 'public.claim_webhook_deliveries(int)', 'execute')
  and not has_function_privilege('authenticated', 'public.emit_api_event(uuid,text,text,uuid,jsonb)', 'execute'), 'bare service_role');
select set_config('request.jwt.claim.sub', (select user_id::text from public.organization_members where role = 'owner' limit 1), false);
set role authenticated;
select pg_temp.assert((select count(*) = 0 from public.api_events) and (select count(*) = 0 from public.webhook_deliveries)
  and (select count(*) = 0 from public.api_idempotency) and (select count(*) = 0 from public.api_keys), 'eier i en annen organisasjon ser ingenting');
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- En vanlig innlogget eier kan lage nøkkel og webhook i egen organisasjon (ikke i andres), og endringene hen gjør blir hendelser
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f9', 'api-eier@example.no');
insert into public.organization_members (organization_id, user_id, role) values ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f9', 'owner');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f9', false);
set role authenticated;
insert into public.api_keys (organization_id, name, prefix, key_hash, scopes) values ('a0000000-0000-0000-0000-000000000001', 'Eier', 'ng_live_e', 'hash-e', '{tasks:read}');
insert into public.webhook_endpoints (organization_id, url) values ('a0000000-0000-0000-0000-000000000001', 'https://a.example/eier');
do $$ begin
  begin
    insert into public.api_keys (organization_id, name, prefix, key_hash) values ('a0000000-0000-0000-0000-000000000002', 'Tyv', 'x', 'hash-x');
  exception when insufficient_privilege then return; end;
  raise exception 'TEST FEILET: nøkkel i en annen organisasjon';
end $$;
insert into public.tasks (organization_id, property_id, title) values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Fra dashbordet');
insert into public.unit_calendar (unit_id, organization_id, date, closed) select id, organization_id, '2027-05-01', true from public.units where property_id = 'b0000000-0000-0000-0000-000000000001';
select pg_temp.assert((select count(*) = 1 from public.api_events e join public.tasks k on k.id = e.entity_id where e.type = 'task.created' and k.title = 'Fra dashbordet'), 'oppgave fra dashbordet gir hendelse');
select pg_temp.assert((select count(*) = 1 from public.api_events where type = 'calendar.updated' and data ->> 'from' = '2027-05-01'), 'kalender fra dashbordet gir hendelse');
reset role;
select set_config('request.jwt.claim.sub', '', false);

-- Sletting av hele organisasjonen skal fortsatt virke
delete from public.organizations where slug in ('api-a', 'api-b');
select pg_temp.assert((select count(*) = 0 from public.api_events where organization_id = 'a0000000-0000-0000-0000-000000000001'), 'ryddet');
