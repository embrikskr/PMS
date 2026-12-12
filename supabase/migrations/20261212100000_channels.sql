-- Kanalsynk: koblinger mot kanaler (iCal / Channex), importerte iCal-hendelser,
-- eksportlenker, synklogg og dobbeltbookingkonflikter.
-- Avhenger av: organizations, properties, units, bookings, enum channel_id,
-- booking_kind, org_role og hjelperne is_org_member / has_org_role
-- (migrasjonene 20261212000001–20261212000009).
-- Synkjobben skriver med service_role og går utenom RLS.

create table public.channel_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  unit_id uuid not null references public.units(id) on delete cascade,
  provider text not null check (provider in ('ical', 'channex')),
  channel public.channel_id not null,
  enabled boolean not null default true,
  ical_import_url text,
  channex_property_id text,
  channex_room_type_id text,
  channex_rate_plan_id text,
  etag text,
  last_modified text,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, provider, channel),
  constraint ical_needs_url check (provider <> 'ical' or ical_import_url is not null),
  constraint ical_url_https check (ical_import_url is null or ical_import_url ~* '^(https|webcal)://')
);
create index channel_connections_org_idx on public.channel_connections (organization_id);
create index channel_connections_channex_rt_idx on public.channel_connections (channex_room_type_id)
  where channex_room_type_id is not null;
create index channel_connections_channex_prop_idx on public.channel_connections (channex_property_id)
  where channex_property_id is not null;

create table public.channel_external_events (
  connection_id uuid not null references public.channel_connections(id) on delete cascade,
  uid text not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  check_in date not null,
  check_out date not null,
  summary text,
  description text,
  kind public.booking_kind not null default 'reservation',
  hash text not null,
  booking_id uuid references public.bookings(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (connection_id, uid)
);
create index channel_external_events_org_idx on public.channel_external_events (organization_id);

create table public.ical_export_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  connection_id uuid references public.channel_connections(id) on delete cascade,
  -- 64 hex-tegn fra to tilfeldige UUID-er; lenken er hemmeligheten.
  token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  label text,
  -- Kanalen som henter lenken; dens egne bookinger utelates for å unngå ekko.
  exclude_channel public.channel_id,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index ical_export_tokens_unit_idx on public.ical_export_tokens (unit_id);

create table public.channel_sync_runs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid not null references public.channel_connections(id) on delete cascade,
  provider text not null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  ok boolean not null,
  created_count int not null default 0,
  updated_count int not null default 0,
  cancelled_count int not null default 0,
  conflict_count int not null default 0,
  error text
);
create index channel_sync_runs_conn_idx on public.channel_sync_runs (connection_id, started_at desc);

create table public.booking_conflicts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  booking_a_id uuid not null references public.bookings(id) on delete cascade,
  booking_b_id uuid not null references public.bookings(id) on delete cascade,
  severity text not null check (severity in ('double_booking', 'possible_echo')),
  overlap_from date not null,
  overlap_to date not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  detected_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (booking_a_id <> booking_b_id)
);
create unique index booking_conflicts_open_pair_idx
  on public.booking_conflicts (booking_a_id, booking_b_id) where status = 'open';
create index booking_conflicts_unit_idx on public.booking_conflicts (unit_id, status);

-- updated_at
create or replace function public.channels_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger channel_connections_touch before update on public.channel_connections
  for each row execute function public.channels_touch_updated_at();
create trigger channel_external_events_touch before update on public.channel_external_events
  for each row execute function public.channels_touch_updated_at();

-- RLS
alter table public.channel_connections enable row level security;
alter table public.channel_external_events enable row level security;
alter table public.ical_export_tokens enable row level security;
alter table public.channel_sync_runs enable row level security;
alter table public.booking_conflicts enable row level security;

create policy "members read connections" on public.channel_connections
  for select using (public.is_org_member(organization_id));
create policy "managers write connections" on public.channel_connections
  for all using (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]));

create policy "members read external events" on public.channel_external_events
  for select using (public.is_org_member(organization_id));

create policy "managers read export tokens" on public.ical_export_tokens
  for select using (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]));
create policy "managers write export tokens" on public.ical_export_tokens
  for all using (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]));

create policy "members read sync runs" on public.channel_sync_runs
  for select using (public.is_org_member(organization_id));

create policy "members read conflicts" on public.booking_conflicts
  for select using (public.is_org_member(organization_id));
create policy "managers update conflicts" on public.booking_conflicts
  for update using (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[]));
