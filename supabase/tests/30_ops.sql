-- Tester for smartlås, ID-sjekk og hyttedrift (kjøres etter 20_payments.sql av run.sh).
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

-- Som Pia (eier, fra 20_payments): lås, kode og verifisering på egen booking
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
insert into public.smart_locks (organization_id, property_id, provider, brand, name, external_id)
select organization_id, id, 'demo', 'nuki', 'Hoveddør', 'demo-1' from public.properties where name = 'Pias hytte';
insert into public.lock_access_codes (organization_id, lock_id, booking_id, kind, name, code, starts_at, ends_at, status)
select l.organization_id, l.id, b.id, 'guest', 'Ola FJ', '349876', now(), now() + interval '2 days', 'active'
from public.smart_locks l join public.bookings b on b.organization_id = l.organization_id;
select pg_temp.assert((select count(*) from public.lock_access_codes) = 1, 'Pia ser sin dørkode');

-- Samme kode kan ikke ligge aktiv to ganger i samme lås
do $$ begin
  insert into public.lock_access_codes (organization_id, lock_id, kind, name, code, starts_at, ends_at, status)
  select organization_id, lock_id, 'manual', 'Dobbel', '349876', now(), now() + interval '1 day', 'active' from public.lock_access_codes;
  raise exception 'TEST FEILET: duplikat kode ble godtatt';
exception when unique_violation then null; end $$;

insert into public.guest_verifications (organization_id, booking_id, token, expected_name, expires_at)
select organization_id, id, 'tok-1', 'Ola Nordmann', now() + interval '30 days' from public.bookings;
insert into public.cabin_settings (property_id, organization_id, wood_stock) select id, organization_id, 5 from public.properties where name = 'Pias hytte';
insert into public.addons (organization_id, name, price) select id, 'Ved', 150 from public.organizations where name = 'Pia Utleie AS';

-- Per (annen organisasjon) ser ingenting av dette
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.assert((select count(*) from public.smart_locks) = 0, 'Per ser ikke Pias låser');
select pg_temp.assert((select count(*) from public.lock_access_codes) = 0, 'Per ser ikke Pias dørkoder');
select pg_temp.assert((select count(*) from public.guest_verifications) = 0, 'Per ser ikke Pias ID-sjekker');
select pg_temp.assert((select count(*) from public.cabin_settings) = 0, 'Per ser ikke Pias hytteinnstillinger');
select pg_temp.assert((select count(*) from public.addons) = 0, 'Per ser ikke Pias tillegg');

reset role;
