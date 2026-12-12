-- Renhold lagret ordentlig: vaskere med personlig lenke (token lagres bare som hash),
-- fast vasker og sats per eiendom, vaskebilder, avvik, varslingslogg.
-- Bygger på 20261212000005_operations.sql (tasks) og 20261212140000_ops.sql (task_reports, bøtta task-photos).

-- ---------- Vaskere ----------
create table if not exists public.cleaners (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  language text not null default 'nb' check (language in ('nb', 'en', 'pl', 'uk', 'lt', 'ro', 'sv', 'da', 'fi')),
  active boolean not null default true,
  notify boolean not null default true,            -- e-postvarsler av/på
  token_hash text unique,                          -- sha256 av lenketokenet. Null = ingen gyldig lenke.
  token_created_at timestamptz,
  token_last_used_at timestamptz,
  hourly_rate numeric(10,2) check (hourly_rate >= 0),  -- null = betales per vask (sats på eiendommen)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Oppgaver peker på vaskeren med navn (tasks.assignee_name), så navnet må være entydig i organisasjonen.
create unique index if not exists cleaners_org_name_uniq on public.cleaners(organization_id, lower(name));
drop trigger if exists cleaners_updated_at on public.cleaners;
create trigger cleaners_updated_at before update on public.cleaners for each row execute function public.set_updated_at();

-- Fast vasker, sats per vask, vertens notat og eventuell fast dørkode til vaskeren, per eiendom.
create table if not exists public.property_cleaning (
  property_id uuid primary key references public.properties(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  cleaner_id uuid references public.cleaners(id) on delete set null,
  rate_per_clean numeric(10,2) check (rate_per_clean >= 0),
  cleaner_note text not null default '',
  door_code text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists property_cleaning_org_idx on public.property_cleaning(organization_id);

-- ---------- Rapport: bilder og avvik ----------
alter table public.task_reports add column if not exists cleaner_id uuid references public.cleaners(id) on delete set null;
alter table public.task_reports add column if not exists cleaner_name text;

create table if not exists public.task_issues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  property_id uuid references public.properties(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  text text not null,
  severity text not null default 'normal' check (severity in ('lav', 'normal', 'høy')),
  status text not null default 'open' check (status in ('open', 'resolved')),
  reported_by text not null default '',
  followup_task_id uuid references public.tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists task_issues_org_open_idx on public.task_issues(organization_id, created_at desc) where status = 'open';
create index if not exists task_issues_task_idx on public.task_issues(task_id);

-- Bildene ligger i den private bøtta task-photos under <organization_id>/<task_id>/<id>.jpg.
create table if not exists public.task_photos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  issue_id uuid references public.task_issues(id) on delete set null,
  path text not null,
  by_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists task_photos_task_idx on public.task_photos(task_id, created_at);

-- ---------- Varslingslogg ----------
-- Én rad per vasker og nøkkel ("task:<id>" eller "digest:<dato>"). version = det vaskeren sist ble
-- varslet om, så samme endring aldri sendes to ganger. task-id er tekst uten fremmednøkkel, slik at
-- vi kan varsle om en oppgave som er slettet eller avlyst.
create table if not exists public.cleaner_notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  cleaner_id uuid not null references public.cleaners(id) on delete cascade,
  key text not null,
  kind text not null check (kind in ('seen', 'new', 'changed', 'cancelled', 'digest')),
  version text not null default '',
  due_on date,
  snapshot jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (cleaner_id, key)
);
create index if not exists cleaner_notifications_org_idx on public.cleaner_notifications(organization_id, due_on);

-- ---------- Lagring av bilder ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('task-photos', 'task-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Lese- og opplastingspolicy for medlemmer finnes fra 20261212140000_ops.sql. Vaskeappen laster opp
-- via serveren (service-rollen) og verten ser bildene med signerte URL-er.
drop policy if exists "ledere sletter oppgavebilder" on storage.objects;
create policy "ledere sletter oppgavebilder" on storage.objects for delete to authenticated
  using (bucket_id = 'task-photos' and public.can_manage(((storage.foldername(name))[1])::uuid));

-- ---------- RLS ----------
alter table public.cleaners enable row level security;
alter table public.property_cleaning enable row level security;
alter table public.task_issues enable row level security;
alter table public.task_photos enable row level security;
alter table public.cleaner_notifications enable row level security;

do $$
declare t text;
begin
  -- Vaskerlisten har kontaktinfo og lenke-hash: bare ledere.
  foreach t in array array['cleaners', 'property_cleaning'] loop
    execute format('drop policy if exists "ledere leser" on public.%I', t);
    execute format('drop policy if exists "ledere oppretter" on public.%I', t);
    execute format('drop policy if exists "ledere endrer" on public.%I', t);
    execute format('drop policy if exists "ledere sletter" on public.%I', t);
    execute format('create policy "ledere leser" on public.%I for select to authenticated using (public.can_manage(organization_id))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
  foreach t in array array['task_issues', 'task_photos'] loop
    execute format('drop policy if exists "personale leser" on public.%I', t);
    execute format('drop policy if exists "ledere oppretter" on public.%I', t);
    execute format('drop policy if exists "ledere endrer" on public.%I', t);
    execute format('drop policy if exists "ledere sletter" on public.%I', t);
    execute format('create policy "personale leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;
-- Varslingsloggen skrives bare av serveren (service-rollen). Ledere kan lese den.
drop policy if exists "ledere leser" on public.cleaner_notifications;
create policy "ledere leser" on public.cleaner_notifications for select to authenticated using (public.can_manage(organization_id));

-- ---------- Automatisk vaskeoppgave: fast vasker, standard sjekkliste, gjenåpning ----------
-- Erstatter funksjonen fra 20261212000005_operations.sql. Gjelder alle bookinger i tabellen,
-- også de som importeres fra iCal/Channex.
create or replace function public.handle_booking_cleaning_task()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  co_time time;
  tz text;
  cleaner text;
  due timestamptz;
begin
  if new.kind <> 'reservation' then return new; end if;
  if coalesce((select (settings ->> 'auto_cleaning_tasks')::boolean from public.organizations where id = new.organization_id), true) is not true then
    return new;
  end if;
  select check_out_time, timezone into co_time, tz from public.properties where id = new.property_id;
  due := (new.check_out + coalesce(co_time, '11:00')) at time zone coalesce(tz, 'Europe/Oslo');

  if new.status in ('confirmed', 'checked_in') and (tg_op = 'INSERT' or old.status not in ('confirmed', 'checked_in')) then
    if exists (select 1 from public.tasks where booking_id = new.id and type = 'cleaning' and auto_created and status = 'cancelled') then
      -- Bookingen ble bekreftet igjen etter en avbestilling: åpne oppgaven på nytt.
      update public.tasks set status = 'todo', due_at = due
       where booking_id = new.id and type = 'cleaning' and auto_created and status = 'cancelled';
    elsif not exists (select 1 from public.tasks where booking_id = new.id and type = 'cleaning') then
      select c.name into cleaner
        from public.property_cleaning pc join public.cleaners c on c.id = pc.cleaner_id
       where pc.property_id = new.property_id and c.active;
      insert into public.tasks (organization_id, property_id, unit_id, booking_id, type, title, due_at, auto_created, assignee_name, checklist)
      values (new.organization_id, new.property_id, new.unit_id, new.id, 'cleaning', 'Vask etter utsjekk', due, true, cleaner,
              '[{"label":"Skift sengetøy og håndklær","done":false},{"label":"Vask bad og kjøkken","done":false},{"label":"Støvsug og vask gulv","done":false},{"label":"Fyll på forbruksvarer","done":false},{"label":"Ta bilder til rapport","done":false}]'::jsonb);
    end if;
  elsif new.status in ('cancelled', 'no_show') then
    update public.tasks set status = 'cancelled' where booking_id = new.id and auto_created and status = 'todo';
  elsif tg_op = 'UPDATE' and new.check_out <> old.check_out then
    update public.tasks set due_at = due
     where booking_id = new.id and auto_created and type = 'cleaning' and status = 'todo';
  end if;
  return new;
end;
$$;
