-- Tilgangsstyring per rolle (punkt 10): vaskere og andre begrensede roller skal ikke se
-- gjeste-, betalings- eller innstillingsdata. Strammer inn RLS på tabellene fra de 14 første
-- migrasjonene. Idempotent: alle policyer droppes med «if exists» før de lages på nytt.
--
-- ROLLER (public.org_role) OG HVA DE NÅR
-- ---------------------------------------------------------------------------------------------
-- owner / admin («admin»):  alt i egen organisasjon. Eneste som kan endre organisasjon, team,
--                           invitasjoner, API-nøkler, webhooks, og se abonnement/tilbud.
-- manager («leder»):        all drift og økonomi (les + skriv), men ikke team, API-nøkler,
--                           webhooks, abonnement.
-- staff («personale»):      drift: eiendommer, kalender, bookinger, gjester, meldinger, oppgaver,
--                           anmeldelser, gjesteguide, hyttedrift. Ikke betalinger/faktura/økonomi/
--                           eiere/prising/kanaloppsett/innstillinger.
-- cleaner («vasker»):       bare egne tildelte oppgaver og det oppgaven trenger.
-- eierportal (owners.user_id, ikke medlem): egen eierpost, avtale, sendte oppgjør, egne
--                           eiendommer og bookinger/utlegg på dem. Uendret, men herdet.
--
-- TABELL                         LES                              SKRIV
-- organizations                  alle medlemmer (*1)              owner/admin (slett: owner)
-- profiles                       egen; personale ser teamet       egen
-- organization_members           egen rad; personale ser teamet   owner/admin (eier-rad: bare owner)
-- organization_invitations       owner/admin                      owner/admin
-- owners                         leder + eierportal (seg selv)    leder
-- properties, units,             personale; vasker bare der hen   leder
--   property_photos                har en tildelt oppgave; eierportal egne eiendommer
-- rate_plans, unit_calendar      personale                        leder
-- guests                         personale                        personale (slett: leder)
-- bookings                       personale; eierportal egne       personale (slett: leder)
--                                (vasker: IKKE raden, bare public.my_task_stays())
-- conversations, messages        personale                        personale (slett: leder)
-- message_templates              personale                        leder
-- tasks                          personale; vasker egne tildelte  personale; vasker bare status/
--                                                                 sjekkliste/bilder på egne
-- task_reports                   personale; vasker egne oppgaver  leder; vasker egne oppgaver
-- reviews                        personale                        leder
-- expenses                       leder; eierportal (viderefakt.)  leder
-- api_keys, webhook_endpoints    owner/admin                      owner/admin
-- activity_log                   leder                            (bare triggere/service_role)
-- ai_usage                       leder                            personale logger egen bruk
-- channel_connections,           leder                            leder
--   ical_export_tokens, inbox_routes
-- channel_external_events,       personale                        (service_role); konflikter: leder
--   channel_sync_runs, booking_conflicts
-- payment_accounts, payments,    leder                            leder (faktura: service_role)
--   refunds, invoices, invoice_lines
-- payment_events                 leder                            (service_role)
-- subscriptions, billing_offers  owner/admin                      (service_role)
-- quote_requests                 owner/admin                      owner/admin (insert)
-- automations, automation_runs,  personale                        leder
--   guidebooks
-- notifications                  mottaker; leder ser felles       mottaker markerer lest
-- owner_agreements,              leder + eierportal (egne)        leder
--   owner_statements
-- accounting_settings/_exports   leder                            leder
-- smart_locks, lock_access_codes, lock_settings, guest_verifications, id_settings
--                                leder                            leder
-- cabin_settings, addons, addon_orders, meter_readings, wood_log
--                                personale                        leder
-- pricing_settings, price_suggestions, autopilot_settings
--                                leder                            leder
-- Visninger booking_overview og property_monthly_stats er security_invoker og følger tabellene.
-- Storage: property-photos (offentlig bøtte) skrives av leder. task-photos: personale leser og
--   laster opp i egen org; vasker bare under <org>/<oppgave-id>/ for egne oppgaver.
--
-- (*1) Vaskeren må kunne lese organisasjonsraden (navn) for å komme inn i appen. Ikke legg
--      hemmeligheter i organizations.settings.

-- ---------- Hjelpere ----------
create or replace function public.is_staff(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role(org, array['owner','admin','manager','staff']::public.org_role[]);
$$;

create or replace function public.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_org_role(org, array['owner','admin']::public.org_role[]);
$$;

-- Er oppgaven tildelt innlogget bruker (og brukeren fortsatt medlem)?
create or replace function public.is_my_task(task uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tasks t
     where t.id = task and t.assigned_to = (select auth.uid())
       and public.is_org_member(t.organization_id)
  );
$$;

-- Eiendommer der innlogget bruker har en tildelt oppgave som ikke er kansellert.
create or replace function public.my_task_property_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select distinct t.property_id from public.tasks t
   where t.assigned_to = (select auth.uid()) and t.status <> 'cancelled'
     and t.property_id is not null and public.is_org_member(t.organization_id);
$$;

-- Eierportal: eiendommer som tilhører innlogget eier.
create or replace function public.my_owner_property_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.properties p where p.owner_id in (select public.my_owner_ids());
$$;

-- Det en vasker trenger om oppholdet bak en tildelt oppgave: datoer, tider og antall gjester.
-- Ingen navn, kontaktinfo, notater eller beløp.
create or replace function public.my_task_stays()
returns table (
  task_id uuid, booking_id uuid, property_id uuid, check_in date, check_out date,
  arrival_time time, departure_time time, adults int, children int, infants int, pets int,
  booking_status public.booking_status
) language sql stable security definer set search_path = '' as $$
  select t.id, b.id, b.property_id, b.check_in, b.check_out, b.arrival_time, b.departure_time,
         b.adults, b.children, b.infants, b.pets, b.status
    from public.tasks t join public.bookings b on b.id = t.booking_id
   where t.assigned_to = (select auth.uid()) and t.status <> 'cancelled'
     and public.is_org_member(t.organization_id);
$$;

revoke all on function public.is_staff(uuid) from public, anon;
revoke all on function public.is_org_admin(uuid) from public, anon;
revoke all on function public.is_my_task(uuid) from public, anon;
revoke all on function public.my_task_property_ids() from public, anon;
revoke all on function public.my_owner_property_ids() from public, anon;
revoke all on function public.my_task_stays() from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;
grant execute on function public.is_org_admin(uuid) to authenticated, service_role;
grant execute on function public.is_my_task(uuid) to authenticated, service_role;
grant execute on function public.my_task_property_ids() to authenticated, service_role;
grant execute on function public.my_owner_property_ids() to authenticated, service_role;
grant execute on function public.my_task_stays() to authenticated, service_role;

-- ---------- Team ----------
drop policy if exists "egen profil" on public.profiles;
create policy "egen profil" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.organization_members m
      where m.user_id = profiles.id and public.is_staff(m.organization_id)
    )
  );

drop policy if exists "medlemmer ser medlemmer" on public.organization_members;
create policy "medlemmer ser medlemmer" on public.organization_members
  for select to authenticated using (
    user_id = (select auth.uid()) or public.is_staff(organization_id)
  );

-- En admin skal ikke kunne endre eller degradere eieren.
drop policy if exists "admin endrer medlemmer" on public.organization_members;
create policy "admin endrer medlemmer" on public.organization_members
  for update to authenticated
  using (public.is_org_admin(organization_id)
         and (role <> 'owner' or public.has_org_role(organization_id, array['owner']::public.org_role[])))
  with check (public.is_org_admin(organization_id)
              and (role <> 'owner' or public.has_org_role(organization_id, array['owner']::public.org_role[])));

-- ---------- Eiendommer ----------
drop policy if exists "medlemmer leser" on public.owners;
create policy "medlemmer leser" on public.owners
  for select to authenticated using (public.can_manage(organization_id));

do $$
declare t text;
begin
  foreach t in array array['properties','units','property_photos'] loop
    execute format('drop policy if exists "medlemmer leser" on public.%I', t);
    execute format(
      'create policy "medlemmer leser" on public.%I for select to authenticated using (
         public.is_staff(organization_id) or %s in (select public.my_task_property_ids()))',
      t, case when t = 'properties' then 'id' else 'property_id' end);
  end loop;
  foreach t in array array['rate_plans','unit_calendar','message_templates','automations','automation_runs','guidebooks'] loop
    execute format('drop policy if exists "medlemmer leser" on public.%I', t);
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.is_staff(organization_id))', t);
  end loop;
end $$;

drop policy if exists "eier leser egne eiendommer" on public.properties;
create policy "eier leser egne eiendommer" on public.properties
  for select to authenticated using (owner_id in (select public.my_owner_ids()));

-- ---------- Bookinger ----------
-- Vaskeren leser ikke bookingraden lenger (den har beløp, notater og rådata fra kanalen).
-- Oppholdsdata for egne oppgaver hentes med public.my_task_stays().
drop policy if exists "medlemmer leser" on public.bookings;
create policy "medlemmer leser" on public.bookings
  for select to authenticated using (public.is_staff(organization_id));

drop policy if exists "eier leser bookinger på egne eiendommer" on public.bookings;
create policy "eier leser bookinger på egne eiendommer" on public.bookings
  for select to authenticated using (property_id in (select public.my_owner_property_ids()));

-- ---------- Oppgaver ----------
-- Den som bare er tildelt (vasker) kan endre status, sjekkliste og bilder, ikke flytte, omtildele
-- eller endre pris/innhold. Uten innlogget bruker (service_role, cron) gjelder ingen sperre.
create or replace function public.guard_task_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.is_staff(old.organization_id) then
    return new;
  end if;
  if (new.organization_id, new.property_id, new.unit_id, new.booking_id, new.type, new.title,
      new.description, new.priority, new.due_at, new.starts_at, new.assigned_to, new.assignee_name,
      new.cost, new.currency, new.auto_created, new.created_by)
     is distinct from
     (old.organization_id, old.property_id, old.unit_id, old.booking_id, old.type, old.title,
      old.description, old.priority, old.due_at, old.starts_at, old.assigned_to, old.assignee_name,
      old.cost, old.currency, old.auto_created, old.created_by) then
    raise exception 'Du kan bare endre status, sjekkliste og bilder på egne oppgaver'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists tasks_guard_update on public.tasks;
create trigger tasks_guard_update before update on public.tasks
  for each row execute function public.guard_task_update();

drop policy if exists "personale leser" on public.task_reports;
create policy "personale leser" on public.task_reports
  for select to authenticated using (public.is_staff(organization_id) or public.is_my_task(task_id));
drop policy if exists "tildelt rapporterer" on public.task_reports;
create policy "tildelt rapporterer" on public.task_reports
  for insert to authenticated
  with check (public.is_org_member(organization_id) and public.is_my_task(task_id));
drop policy if exists "tildelt oppdaterer rapport" on public.task_reports;
create policy "tildelt oppdaterer rapport" on public.task_reports
  for update to authenticated
  using (public.is_my_task(task_id))
  with check (public.is_org_member(organization_id) and public.is_my_task(task_id));

-- Utlegg er økonomidata: ledere (og eierportalen via egen policy).
drop policy if exists "medlemmer leser" on public.expenses;
create policy "medlemmer leser" on public.expenses
  for select to authenticated using (public.can_manage(organization_id));

-- ---------- Plattform ----------
drop policy if exists "medlem logger egen bruk" on public.ai_usage;
create policy "medlem logger egen bruk" on public.ai_usage
  for insert to authenticated
  with check (public.is_staff(organization_id) and user_id = (select auth.uid()));

-- ---------- Kanaler og innboks ----------
drop policy if exists "members read connections" on public.channel_connections;
drop policy if exists "managers write connections" on public.channel_connections;
drop policy if exists "managers read connections" on public.channel_connections;
create policy "managers read connections" on public.channel_connections
  for select to authenticated using (public.can_manage(organization_id));
create policy "managers write connections" on public.channel_connections
  for all to authenticated using (public.can_manage(organization_id))
  with check (public.can_manage(organization_id));

drop policy if exists "members read external events" on public.channel_external_events;
create policy "members read external events" on public.channel_external_events
  for select to authenticated using (public.is_staff(organization_id));

drop policy if exists "managers read export tokens" on public.ical_export_tokens;
drop policy if exists "managers write export tokens" on public.ical_export_tokens;
drop policy if exists "managers read export tokens" on public.ical_export_tokens;
create policy "managers read export tokens" on public.ical_export_tokens
  for select to authenticated using (public.can_manage(organization_id));
create policy "managers write export tokens" on public.ical_export_tokens
  for all to authenticated using (public.can_manage(organization_id))
  with check (public.can_manage(organization_id));

drop policy if exists "members read sync runs" on public.channel_sync_runs;
create policy "members read sync runs" on public.channel_sync_runs
  for select to authenticated using (public.is_staff(organization_id));

drop policy if exists "members read conflicts" on public.booking_conflicts;
drop policy if exists "managers update conflicts" on public.booking_conflicts;
create policy "members read conflicts" on public.booking_conflicts
  for select to authenticated using (public.is_staff(organization_id));
create policy "managers update conflicts" on public.booking_conflicts
  for update to authenticated using (public.can_manage(organization_id))
  with check (public.can_manage(organization_id));

drop policy if exists "medlemmer leser" on public.inbox_routes;
create policy "medlemmer leser" on public.inbox_routes
  for select to authenticated using (public.can_manage(organization_id));

-- ---------- Betaling, faktura og abonnement ----------
do $$
declare t text;
begin
  foreach t in array array['payment_accounts','payments','invoices','invoice_lines','refunds'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.can_manage(organization_id))', t || '_select', t);
  end loop;
  foreach t in array array['subscriptions','billing_offers','quote_requests'] loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_admin(organization_id))', t || '_select', t);
  end loop;
end $$;

drop policy if exists quote_requests_insert on public.quote_requests;
create policy quote_requests_insert on public.quote_requests for insert to authenticated
  with check (public.is_org_admin(organization_id));

-- ---------- Prising og autopilot ----------
do $$
declare t text;
begin
  foreach t in array array['pricing_settings','price_suggestions','autopilot_settings'] loop
    execute format('drop policy if exists "medlemmer leser" on public.%I', t);
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

-- ---------- Storage: oppgavebilder ----------
-- Filsti: <organization_id>/<task_id>/<fil>. Sammenligner som tekst så ugyldige stier ikke kaster.
create or replace function public.can_access_task_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
     where m.user_id = (select auth.uid())
       and m.organization_id::text = split_part(object_name, '/', 1)
       and (m.role <> 'cleaner' or exists (
             select 1 from public.tasks t
              where t.id::text = split_part(object_name, '/', 2)
                and t.organization_id = m.organization_id
                and t.assigned_to = m.user_id))
  );
$$;
revoke all on function public.can_access_task_photo(text) from public, anon;
grant execute on function public.can_access_task_photo(text) to authenticated, service_role;

drop policy if exists "medlemmer leser oppgavebilder" on storage.objects;
create policy "medlemmer leser oppgavebilder" on storage.objects for select to authenticated
  using (bucket_id = 'task-photos' and public.can_access_task_photo(name));
drop policy if exists "medlemmer laster opp oppgavebilder" on storage.objects;
create policy "medlemmer laster opp oppgavebilder" on storage.objects for insert to authenticated
  with check (bucket_id = 'task-photos' and public.can_access_task_photo(name));
