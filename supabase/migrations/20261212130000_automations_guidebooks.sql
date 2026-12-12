-- Automasjoner (trigger → betingelser → handlinger), kjørelogg, varsler og gjesteguider.
-- Eies av automasjon/guidebok-tråden. Motoren ligger i src/lib/automations, guiden i src/lib/guidebook.

create type public.automation_run_status as enum ('success', 'skipped', 'failed', 'dry_run');

create table public.automations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  enabled boolean not null default true,
  preset text,                                   -- f.eks. 'booking_confirmation'
  trigger jsonb not null,                        -- {type, offsetDays?, at?, delayMinutes?}
  conditions jsonb not null default '[]'::jsonb, -- [{field, op, value}]
  actions jsonb not null default '[]'::jsonb,    -- [{type: send_message|create_task|notify|add_tag, ...}]
  property_ids uuid[],                           -- null = alle eiendommer
  active_since timestamptz not null default now(), -- fyrer bare for hendelser etter dette (ingen bakoverkjøring)
  run_count int not null default 0,
  last_run_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(trigger) = 'object' and trigger ? 'type'),
  check (jsonb_typeof(conditions) = 'array'),
  check (jsonb_typeof(actions) = 'array')
);
create index automations_org_idx on public.automations(organization_id) where enabled;
create trigger automations_updated_at before update on public.automations for each row execute function public.set_updated_at();

-- Når en automasjon slås på igjen, starter den fra nå (ikke etterslep av gamle hendelser).
create or replace function public.handle_automation_enabled()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.enabled and not old.enabled then
    new.active_since := now();
  end if;
  return new;
end;
$$;
create trigger automations_enabled before update of enabled on public.automations
  for each row execute function public.handle_automation_enabled();

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  automation_id uuid not null references public.automations(id) on delete cascade,
  automation_name text not null,
  booking_id uuid references public.bookings(id) on delete set null,
  dedupe_key text not null,                      -- hindrer dobbel kjøring av samme hendelse
  status public.automation_run_status not null,
  due_at timestamptz not null,
  executed_at timestamptz not null default now(),
  reason text,
  results jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create unique index automation_runs_dedupe_uniq on public.automation_runs(organization_id, dedupe_key);
create index automation_runs_org_due_idx on public.automation_runs(organization_id, due_at desc);
create index automation_runs_automation_idx on public.automation_runs(automation_id, due_at desc);

-- Teller og sist kjørt på automasjonen.
create or replace function public.handle_automation_run()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'success' then
    update public.automations
       set run_count = run_count + 1,
           last_run_at = greatest(coalesce(last_run_at, new.executed_at), new.executed_at)
     where id = new.automation_id and organization_id = new.organization_id;
  end if;
  return new;
end;
$$;
create trigger automation_runs_after_insert after insert on public.automation_runs
  for each row execute function public.handle_automation_run();

-- Varsler til teamet (bjella i dashboardet, e-post/SMS sendes av utsendingslaget).
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,   -- null = alle med rollen / navnet i recipient
  recipient text not null,                       -- rolle (owner/manager/cleaner) eller navn
  via text not null default 'app' check (via in ('app', 'email', 'sms')),
  title text not null,
  body text not null,
  link text,
  booking_id uuid references public.bookings(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  automation_id uuid references public.automations(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_org_created_idx on public.notifications(organization_id, created_at desc);
create index notifications_user_unread_idx on public.notifications(user_id) where read_at is null;

-- Gjesteguide per eiendom, med offentlig delingslenke /guide/<share_token>.
create table public.guidebooks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  title text not null,
  intro text,
  cover_image_url text,
  language text not null default 'nb',
  facts jsonb not null default '{}'::jsonb,      -- {address, wifiName, wifiPassword, checkInTime, checkOutTime, hostName, hostPhone, mapUrl}
  sections jsonb not null default '[]'::jsonb,   -- [{id, kind, title, body, items?, hidden?}]
  published boolean not null default false,
  share_token text not null unique default encode(extensions.gen_random_bytes(9), 'hex'),
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (property_id),
  check (jsonb_typeof(sections) = 'array')
);
create index guidebooks_org_idx on public.guidebooks(organization_id);
create trigger guidebooks_updated_at before update on public.guidebooks for each row execute function public.set_updated_at();

-- Hold properties.guidebook (som AI-svarene leser) i takt med guiden.
create or replace function public.sync_property_guidebook()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.organization_id is distinct from (select organization_id from public.properties where id = new.property_id) then
    raise exception 'property_id tilhører en annen organisasjon';
  end if;
  update public.properties
     set guidebook = jsonb_build_object('intro', new.intro, 'facts', new.facts, 'sections', new.sections, 'language', new.language)
   where id = new.property_id;
  return new;
end;
$$;
create trigger guidebooks_sync after insert or update of intro, facts, sections, language on public.guidebooks
  for each row execute function public.sync_property_guidebook();

-- Offentlig oppslag for /guide/<token>: bare publiserte guider, uten innlogging.
create or replace function public.get_published_guidebook(token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object(
           'id', g.id, 'title', g.title, 'intro', g.intro, 'cover_image_url', coalesce(g.cover_image_url, p.cover_image_url),
           'language', g.language, 'facts', g.facts, 'sections', g.sections, 'updated_at', g.updated_at,
           'property', jsonb_build_object('name', p.name, 'city', p.city, 'latitude', p.latitude, 'longitude', p.longitude),
           'organization', jsonb_build_object('name', o.name))
    into result
    from public.guidebooks g
    join public.properties p on p.id = g.property_id
    join public.organizations o on o.id = g.organization_id
   where g.share_token = token and g.published;
  if result is not null then
    update public.guidebooks set view_count = view_count + 1 where share_token = token;
  end if;
  return result;
end;
$$;
revoke all on function public.get_published_guidebook(text) from public;
grant execute on function public.get_published_guidebook(text) to anon, authenticated;

-- RLS
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
alter table public.notifications enable row level security;
alter table public.guidebooks enable row level security;

create policy "medlemmer leser" on public.automations for select to authenticated using (public.is_org_member(organization_id));
create policy "ledere oppretter" on public.automations for insert to authenticated with check (public.can_manage(organization_id));
create policy "ledere endrer" on public.automations for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
create policy "ledere sletter" on public.automations for delete to authenticated using (public.can_manage(organization_id));

-- Kjøreloggen skrives av cron (service_role); medlemmer kan lese.
create policy "medlemmer leser" on public.automation_runs for select to authenticated using (public.is_org_member(organization_id));

create policy "mottaker eller leder leser" on public.notifications for select to authenticated
  using (public.is_org_member(organization_id) and (user_id = auth.uid() or (user_id is null and public.can_manage(organization_id))));
create policy "mottaker markerer lest" on public.notifications for update to authenticated
  using (public.is_org_member(organization_id) and (user_id = auth.uid() or (user_id is null and public.can_manage(organization_id))))
  with check (public.is_org_member(organization_id));

create policy "medlemmer leser" on public.guidebooks for select to authenticated using (public.is_org_member(organization_id));
create policy "ledere oppretter" on public.guidebooks for insert to authenticated with check (public.can_manage(organization_id));
create policy "ledere endrer" on public.guidebooks for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
create policy "ledere sletter" on public.guidebooks for delete to authenticated using (public.can_manage(organization_id));
