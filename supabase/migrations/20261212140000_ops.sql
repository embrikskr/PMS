-- Drift: smartlås, ID-sjekk av gjester, hyttedrift (tillegg, strøm, ved) og rapporter fra renholder-appen.
-- Eies av tråden «smartlås, renholder-app og BankID». Kjernedata (bookinger, oppgaver) ligger i 0003/0005.

-- ---------- Smartlås ----------
create type public.lock_provider as enum ('seam', 'nuki', 'demo');
create type public.lock_code_kind as enum ('guest', 'cleaner', 'manual');
create type public.lock_code_status as enum ('pending', 'setting', 'active', 'removing', 'removed', 'expired', 'failed');

create table public.smart_locks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  provider public.lock_provider not null,
  brand text not null default 'other',          -- nuki, yale, igloohome, glue, danalock ...
  name text not null,
  external_id text not null,                     -- Seam device_id / Nuki smartlockId
  online boolean not null default false,
  battery numeric(4,3) check (battery between 0 and 1),
  offline_codes boolean not null default false,  -- igloohome algoPIN o.l.
  code_rules jsonb not null default '{"length":6,"allowZero":true,"forbiddenPrefixes":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider, external_id)
);
create index smart_locks_property_idx on public.smart_locks(property_id);
create trigger smart_locks_updated_at before update on public.smart_locks for each row execute function public.set_updated_at();

create table public.lock_access_codes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lock_id uuid not null references public.smart_locks(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  kind public.lock_code_kind not null,
  name text not null,
  code text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status public.lock_code_status not null default 'pending',
  external_id text,
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lock_codes_booking_idx on public.lock_access_codes(booking_id);
create index lock_codes_lock_idx on public.lock_access_codes(lock_id, status);
create index lock_codes_open_idx on public.lock_access_codes(organization_id, ends_at) where status in ('pending', 'setting', 'active', 'failed');
-- Samme kode kan ikke ligge i én lås to ganger samtidig.
create unique index lock_codes_unique_active on public.lock_access_codes(lock_id, code) where status in ('pending', 'setting', 'active') and code <> '';
create trigger lock_access_codes_updated_at before update on public.lock_access_codes for each row execute function public.set_updated_at();

create table public.lock_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  auto_codes boolean not null default true,
  horizon_days int not null default 14 check (horizon_days between 1 and 60),
  early_minutes int not null default 0 check (early_minutes between 0 and 240),
  late_minutes int not null default 30 check (late_minutes between 0 and 240),
  cleaner_codes boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- ID-sjekk (BankID/MitID/FTN) ----------
-- Bevisst dataminimering: ingen fødselsnummer, bare navn, fødselsdato, metode og hash av eID-pseudonymet.
create type public.id_method as enum ('no_bankid', 'se_bankid', 'dk_mitid', 'fi_ftn');
create type public.id_status as enum ('requested', 'started', 'verified', 'mismatch', 'failed', 'manual');

create table public.guest_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  token text not null unique,
  status public.id_status not null default 'requested',
  method public.id_method,
  expected_name text not null default '',
  verified_name text,
  birthdate date,
  age_at_check_in int,
  name_matches boolean,
  subject_hash text,
  pending jsonb,                      -- state/nonce/PKCE mens gjesten er hos BankID
  note text,
  error text,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  expires_at timestamptz not null
);
create index guest_verifications_booking_idx on public.guest_verifications(booking_id);
create index guest_verifications_state_idx on public.guest_verifications((pending ->> 'state')) where pending is not null;

create table public.id_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  require_before_code boolean not null default false,
  min_age int not null default 0 check (min_age between 0 and 99),
  updated_at timestamptz not null default now()
);

-- ---------- Hyttedrift ----------
create table public.cabin_settings (
  property_id uuid primary key references public.properties(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  enabled boolean not null default true,
  plow_assignee text not null default '',
  plow_threshold_cm numeric(5,1) not null default 10,
  water_type text not null default 'helår' check (water_type in ('helår', 'sommervann', 'brønn', 'bæres')),
  frost_alert_c numeric(4,1) not null default -15,
  power_billing text not null default 'inkludert' check (power_billing in ('inkludert', 'etter_forbruk')),
  kwh_price numeric(8,3) not null default 1.5,
  included_kwh_per_night numeric(8,1) not null default 30,
  wood_stock int not null default 0 check (wood_stock >= 0),
  wood_threshold int not null default 3,
  wood_per_stay int not null default 1,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
create index cabin_settings_org_idx on public.cabin_settings(organization_id);

create table public.addons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_ids uuid[],                         -- null = alle eiendommer
  name text not null,
  description text not null default '',
  price numeric(12,2) not null check (price >= 0),
  unit text not null default 'per_opphold' check (unit in ('per_opphold', 'per_natt', 'per_person', 'per_stk')),
  vat_kind text not null default 'extra_service' check (vat_kind in ('extra_service', 'mandatory_fee')),
  task jsonb,                                  -- {type, title, hoursBeforeArrival}
  order_deadline_hours int not null default 24,
  icon text not null default 'sparkles',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index addons_org_idx on public.addons(organization_id);

create table public.addon_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  items jsonb not null,
  total numeric(12,2) not null,
  status text not null default 'bestilt' check (status in ('bestilt', 'betalt', 'levert', 'kansellert')),
  payment_id uuid references public.payments(id) on delete set null,
  task_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index addon_orders_booking_idx on public.addon_orders(booking_id);
create index addon_orders_payment_idx on public.addon_orders(payment_id);

create table public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  phase text not null check (phase in ('inn', 'ut')),
  kwh numeric(12,1) not null check (kwh >= 0),
  read_at timestamptz not null default now(),
  read_by text not null,
  photo_path text
);
create index meter_readings_property_idx on public.meter_readings(property_id, read_at desc);

create table public.wood_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  delta int not null,
  stock_after int not null,
  note text not null default '',
  by_name text not null,
  at timestamptz not null default now()
);

-- Rapport fra renholder-appen: tidsbruk og avvik. Bildene ligger i tasks.photos (bøtta task-photos).
create table public.task_reports (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  started_at timestamptz,
  finished_at timestamptz,
  issues jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.payment_accounts add column if not exists swish_payee_alias text;

insert into storage.buckets (id, name, public) values ('task-photos', 'task-photos', false) on conflict (id) do nothing;
create policy "medlemmer leser oppgavebilder" on storage.objects for select to authenticated
  using (bucket_id = 'task-photos' and public.is_org_member(((storage.foldername(name))[1])::uuid));
create policy "medlemmer laster opp oppgavebilder" on storage.objects for insert to authenticated
  with check (bucket_id = 'task-photos' and public.is_org_member(((storage.foldername(name))[1])::uuid));

-- ---------- RLS ----------
-- Dørkoder og ID-data er hemmelige: bare ledere leser. Renholder-appen og gjestesidene går via
-- serveren med service-rollen og signerte lenker.
alter table public.smart_locks enable row level security;
alter table public.lock_access_codes enable row level security;
alter table public.lock_settings enable row level security;
alter table public.guest_verifications enable row level security;
alter table public.id_settings enable row level security;
alter table public.cabin_settings enable row level security;
alter table public.addons enable row level security;
alter table public.addon_orders enable row level security;
alter table public.meter_readings enable row level security;
alter table public.wood_log enable row level security;
alter table public.task_reports enable row level security;

do $$
declare t text;
begin
  foreach t in array array['smart_locks','lock_access_codes','lock_settings','guest_verifications','id_settings'] loop
    execute format('create policy "ledere leser" on public.%I for select to authenticated using (public.can_manage(organization_id))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
  foreach t in array array['cabin_settings','addons','addon_orders','meter_readings','wood_log','task_reports'] loop
    execute format('create policy "personale leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;
