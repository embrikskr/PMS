-- RLS- og triggertester. Feiler med exception hvis noe er galt.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

-- Registrering: Anne oppgir firmanavn -> får org og eierrolle. Bjørn likeså.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'anne@example.no', '{"full_name":"Anne Fjell","company_name":"Fjellhytter AS"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bjorn@example.no', '{"full_name":"Bjørn Sjø","company_name":"Sjøleiligheter"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carl@example.no', '{"full_name":"Carl Vask"}');

select pg_temp.assert((select count(*) from public.profiles) = 3, 'tre profiler');
select pg_temp.assert((select slug from public.organizations where name = 'Fjellhytter AS') = 'fjellhytter-as', 'slug');
select pg_temp.assert((select slug from public.organizations where name = 'Sjøleiligheter') = 'sjoleiligheter', 'slug æøå');
select pg_temp.assert((select default_organization_id is not null from public.profiles where email = 'anne@example.no'), 'default org');

-- Som Anne
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select pg_temp.assert((select count(*) from public.organizations) = 1, 'Anne ser kun sin org');

insert into public.properties (organization_id, name, type, base_price, max_guests, status)
select id, 'Hytta på Geilo', 'cabin', 2500, 8, 'active' from public.organizations;
select pg_temp.assert((select count(*) from public.units) = 1, 'auto-enhet');
select pg_temp.assert((select count(*) from public.rate_plans where is_default and base_price = 2500) = 1, 'auto-prisplan');

insert into public.guests (organization_id, first_name, last_name, email)
select id, 'Ola', 'Nordmann', 'ola@example.no' from public.organizations;

insert into public.bookings (organization_id, unit_id, guest_id, check_in, check_out, channel, source, accommodation_amount, total_amount)
select u.organization_id, u.id, g.id, current_date + 3, current_date + 6, 'airbnb', 'ical', 7500, 8500
from public.units u, public.guests g;

select pg_temp.assert((select nights from public.bookings) = 3, 'netter');
select pg_temp.assert((select confirmation_code like 'FJ%' from public.bookings), 'bekreftelseskode');
select pg_temp.assert((select count(*) from public.tasks where type = 'cleaning' and auto_created) = 1, 'auto vaskeoppgave');
select pg_temp.assert(not public.unit_is_available((select id from public.units), current_date + 4, current_date + 5), 'opptatt');
select pg_temp.assert(public.unit_is_available((select id from public.units), current_date + 6, current_date + 8), 'ledig etter utsjekk');
select pg_temp.assert((select count(*) from public.booking_overview where guest_name = 'Ola Nordmann') = 1, 'oversikt-visning');
select pg_temp.assert((select sum(booked_nights) from public.property_monthly_stats) = 3, 'statistikk');

-- Melding inn -> samtale oppdateres
insert into public.conversations (organization_id, booking_id, guest_id, channel)
select organization_id, id, guest_id, 'airbnb' from public.bookings;
insert into public.messages (organization_id, conversation_id, direction, sender_type, body)
select organization_id, id, 'inbound', 'guest', 'Hei! Når kan vi sjekke inn?' from public.conversations;
select pg_temp.assert((select unread_count from public.conversations) = 1, 'ulest');

-- Avbestilling kansellerer vaskeoppgaven og logges
update public.bookings set status = 'cancelled';
select pg_temp.assert((select status from public.tasks) = 'cancelled', 'vask kansellert');
select pg_temp.assert((select count(*) from public.activity_log where action = 'cancelled') = 1, 'aktivitetslogg');

-- Anne inviterer Carl som vasker
insert into public.organization_invitations (organization_id, email, role)
select id, 'carl@example.no', 'cleaner' from public.organizations;
update public.bookings set status = 'confirmed';

-- Som Bjørn: ser ingenting fra Anne, kan ikke skrive inn i Annes org
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select pg_temp.assert((select count(*) from public.organizations) = 1, 'Bjørn ser kun sin org');
select pg_temp.assert((select count(*) from public.properties) = 0, 'Bjørn ser ikke Annes eiendom');
select pg_temp.assert((select count(*) from public.bookings) = 0, 'Bjørn ser ikke Annes bookinger');
select pg_temp.assert((select count(*) from public.guests) = 0, 'Bjørn ser ikke Annes gjester');
select pg_temp.assert((select count(*) from public.messages) = 0, 'Bjørn ser ikke Annes meldinger');
select pg_temp.assert((select count(*) from public.activity_log) = 0, 'Bjørn ser ikke Annes logg');
do $$ begin
  insert into public.properties (organization_id, name)
  select id, 'Innbrudd' from public.organizations where slug = 'fjellhytter-as';
  -- Bjørn ser ikke Annes org, så select over gir 0 rader; prøv med eksplisitt id:
  insert into public.properties (organization_id, name)
  values ((select organization_id from public.organization_members where user_id = '00000000-0000-0000-0000-00000000000a' limit 1), 'Innbrudd');
  raise exception 'TEST FEILET: Bjørn kunne skrive i Annes org';
exception when insufficient_privilege then null;
end $$;
select pg_temp.assert((select count(*) from public.organization_members) = 1, 'Bjørn ser kun egne medlemskap');
select pg_temp.assert((select count(*) from public.profiles) = 1, 'Bjørn ser kun egen profil');

-- Som Carl: aksepterer invitasjon, er vasker
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select set_config('test.token', (select token from public.organization_invitations limit 1), false);
set role authenticated;
select pg_temp.assert((select count(*) from public.organization_invitations) = 0, 'Carl ser ikke invitasjoner');
select public.accept_invitation(current_setting('test.token')) is not null;
reset role;
select pg_temp.assert((select role from public.organization_members where user_id = '00000000-0000-0000-0000-00000000000c') = 'cleaner', 'Carl er vasker');
set role authenticated;
select pg_temp.assert((select count(*) from public.properties) = 0, 'vasker ser ikke eiendom uten oppgave');
select pg_temp.assert((select count(*) from public.guests) = 0, 'vasker ser ikke gjester');
select pg_temp.assert((select count(*) from public.bookings) = 0, 'vasker ser ikke bookinger uten oppgave');
select pg_temp.assert((select count(*) from public.messages) = 0, 'vasker ser ikke meldinger');
select pg_temp.assert((select count(*) from public.tasks) = 0, 'vasker ser ikke andres oppgaver');
-- Tildeling skjer som service_role (uten innlogget bruker)
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.tasks set assigned_to = '00000000-0000-0000-0000-00000000000c', status = 'todo';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
set role authenticated;
select pg_temp.assert((select count(*) from public.tasks) = 1, 'vasker ser egen oppgave');
select pg_temp.assert((select count(*) from public.properties) = 1, 'vasker ser eiendommen til egen oppgave');
select pg_temp.assert((select count(*) from public.bookings) = 0, 'vasker ser ikke bookingraden, heller ikke for egen oppgave');
select pg_temp.assert((select count(*) from public.my_task_stays() where check_out > check_in) = 1, 'vasker får oppholdsdatoer for egen oppgave');
update public.tasks set status = 'done';
select pg_temp.assert((select completed_by from public.tasks) = '00000000-0000-0000-0000-00000000000c', 'fullført av');
do $$ begin
  update public.properties set name = 'Hacket';
  if exists (select 1 from public.properties where name = 'Hacket') then raise exception 'TEST FEILET: vasker endret eiendom'; end if;
end $$;
do $$ begin
  insert into public.organization_members (organization_id, user_id, role)
  select organization_id, user_id, 'admin' from public.organization_members where user_id = auth.uid();
  raise exception 'TEST FEILET: vasker ga seg selv admin';
exception when insufficient_privilege or unique_violation then null;
end $$;

-- Anonym ser ingenting
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.assert((select count(*) from public.organizations) = 0, 'anon ser ingen org');
select pg_temp.assert((select count(*) from public.bookings) = 0, 'anon ser ingen bookinger');
reset role;
select 'RLS-tester OK';
