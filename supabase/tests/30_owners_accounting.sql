-- Eierhåndtering og regnskap: avtaler, oppgjør, regnskapsoppsett og eierportal.
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'eier1@example.no', '{"full_name":"Eva Eier"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'eier2@example.no', '{"full_name":"Emil Eier"}');

-- Som Anne (forvalter): oppretter to eiere, avtaler og oppgjør
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);

insert into public.owners (organization_id, name, user_id, portal_access)
select id, 'Eva Eier', '00000000-0000-0000-0000-0000000000e1', true from public.organizations where name = 'Fjellhytter AS';
insert into public.owners (organization_id, name, user_id, portal_access)
select id, 'Emil Eier', '00000000-0000-0000-0000-0000000000e2', true from public.organizations where name = 'Fjellhytter AS';
update public.properties set owner_id = (select id from public.owners where name = 'Eva Eier') where name = 'Hytta på Geilo';

insert into public.owner_agreements (organization_id, owner_id, commission_percent, commission_base, valid_from)
select organization_id, id, 18, 'net_of_channel_fees', '2026-01-01' from public.owners;
select pg_temp.assert((select count(*) from public.owner_agreements) = 2, 'avtaler opprettet');

insert into public.owner_statements (organization_id, owner_id, period_start, period_end, status, payout)
select organization_id, id, '2026-10-01', '2026-11-01', 'sent', 12000 from public.owners where name = 'Eva Eier';
insert into public.owner_statements (organization_id, owner_id, period_start, period_end, status, payout)
select organization_id, id, '2026-11-01', '2026-12-01', 'draft', 9000 from public.owners where name = 'Eva Eier';
insert into public.accounting_settings (organization_id, export_format)
select id, 'fiken' from public.organizations where name = 'Fjellhytter AS';

insert into public.expenses (organization_id, property_id, description, amount, billable_to_owner)
select organization_id, id, 'Rørlegger', 2500, true from public.properties where name = 'Hytta på Geilo';
insert into public.expenses (organization_id, property_id, description, amount, billable_to_owner)
select organization_id, id, 'Kaffe til kontoret', 300, false from public.properties where name = 'Hytta på Geilo';

-- Ugyldig: feil grunnlag
do $$ begin
  begin
    insert into public.owner_agreements (organization_id, owner_id, commission_base)
    select organization_id, id, 'tull' from public.owners limit 1;
    raise exception 'TEST FEILET: ugyldig commission_base ble godtatt';
  exception when check_violation then null;
  end;
end $$;

-- Som Bjørn (annen org): ser ingenting
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select pg_temp.assert((select count(*) from public.owner_agreements) = 0, 'Bjørn ser ingen avtaler');
select pg_temp.assert((select count(*) from public.owner_statements) = 0, 'Bjørn ser ingen oppgjør');
select pg_temp.assert((select count(*) from public.accounting_settings) = 0, 'Bjørn ser ikke regnskapsoppsett');
-- Bjørn kan ikke koble en avtale i sin org til Annes eier
do $$ begin
  begin
    reset role;
    set role authenticated;
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
    insert into public.owner_agreements (organization_id, owner_id)
    values ((select id from public.organizations where name = 'Sjøleiligheter'),
            (select id from public.owners where name = 'Eva Eier'));
    raise exception 'TEST FEILET: kryss-org eier ble godtatt';
  exception when raise_exception then
    if sqlerrm like 'TEST FEILET%' then raise; end if;
  end;
end $$;

-- Som Eva (eier i portalen)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
select pg_temp.assert((select count(*) from public.owners) = 1, 'Eva ser bare seg selv');
select pg_temp.assert((select count(*) from public.owner_agreements) = 1, 'Eva ser egen avtale');
select pg_temp.assert((select count(*) from public.owner_statements) = 1, 'Eva ser bare sendte oppgjør');
select pg_temp.assert((select count(*) from public.properties) = 1, 'Eva ser egen eiendom');
select pg_temp.assert((select count(*) from public.bookings) = 1, 'Eva ser bookinger på egen eiendom');
select pg_temp.assert((select count(*) from public.guests) = 0, 'Eva ser ikke gjestedata');
select pg_temp.assert((select count(*) from public.expenses) = 1, 'Eva ser bare viderefakturerte utlegg');
select pg_temp.assert((select count(*) from public.accounting_settings) = 0, 'Eva ser ikke regnskapsoppsett');
select pg_temp.assert((select name from public.owner_portal_org((select id from public.owners))) = 'Fjellhytter AS', 'Eva ser forvalters navn');
do $$ begin
  begin
    update public.owner_statements set status = 'paid';
  exception when others then null;
  end;
end $$;
reset role;
select pg_temp.assert((select count(*) from public.owner_statements where status = 'paid') = 0, 'Eva kan ikke endre oppgjør');
set role authenticated;

-- Som Emil (eier uten eiendom): ser ingenting av Evas
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', false);
select pg_temp.assert((select count(*) from public.owner_statements) = 0, 'Emil ser ikke Evas oppgjør');
select pg_temp.assert((select count(*) from public.properties) = 0, 'Emil ser ikke Evas eiendom');
select pg_temp.assert((select count(*) from public.owner_portal_org((select id from public.owners where name = 'Eva Eier'))) = 0, 'Emil får ikke Evas forvalter');

-- Uten portaltilgang ser Eva ingenting
reset role;
update public.owners set portal_access = false where name = 'Eva Eier';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
select pg_temp.assert((select count(*) from public.owner_statements) = 0, 'portal av: ingen oppgjør');

reset role;
select 'Eier- og regnskapstester OK';
