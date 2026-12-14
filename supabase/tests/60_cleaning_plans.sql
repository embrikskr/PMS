-- Tester for sjekklistemaler og fast vedlikehold (RLS). Bruker Pia og Per fra 20_payments.sql.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
insert into public.checklist_templates (organization_id, name, rooms)
select id, 'Standard utvask', '[{"name":"Bad","items":[{"label":"Vask dusj","photo":true}]}]'::jsonb from public.organizations where name = 'Pia Utleie AS';
insert into public.maintenance_plans (organization_id, title, every, unit, start_on)
select id, 'Sjekk pipe', 1, 'år', current_date + 30 from public.organizations where name = 'Pia Utleie AS';
select pg_temp.assert((select count(*) from public.checklist_templates) = 1, 'Pia ser sin sjekkliste');
select pg_temp.assert((select count(*) from public.maintenance_plans) = 1, 'Pia ser sin vedlikeholdsjobb');

do $$ begin
  insert into public.maintenance_plans (organization_id, title, unit, start_on)
  select organization_id, 'Feil', 'dag', current_date from public.maintenance_plans;
  raise exception 'TEST FEILET: ugyldig intervall ble godtatt';
exception when check_violation then null; end $$;

-- Per (annen organisasjon) ser og endrer ingenting av dette
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.assert((select count(*) from public.checklist_templates) = 0, 'Per ser ikke Pias sjekklister');
select pg_temp.assert((select count(*) from public.maintenance_plans) = 0, 'Per ser ikke Pias vedlikehold');
update public.maintenance_plans set active = false;
reset role;
select pg_temp.assert((select bool_and(active) from public.maintenance_plans), 'Per kan ikke endre Pias vedlikehold');
