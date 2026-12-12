-- Prisoptimalisering (regler + AI-forslag) og meldings-autopilot.

create type public.pricing_mode as enum ('off', 'suggest', 'auto');
create type public.price_suggestion_status as enum ('pending', 'applied', 'rejected', 'expired');
create type public.autopilot_mode as enum ('off', 'draft', 'auto');

-- Prisregler per enhet. rules valideres i appen (src/lib/pricing/settings.ts).
create table public.pricing_settings (
  unit_id uuid primary key references public.units(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  mode public.pricing_mode not null default 'suggest',
  use_ai boolean not null default true,
  min_price numeric(12,2),
  max_price numeric(12,2),
  rules jsonb not null default '{}'::jsonb,
  last_run_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (min_price is null or max_price is null or min_price <= max_price)
);
create index pricing_settings_org_idx on public.pricing_settings(organization_id);
create trigger pricing_settings_updated_at before update on public.pricing_settings for each row execute function public.set_updated_at();
create trigger pricing_settings_org_check before insert or update on public.pricing_settings for each row execute function public.check_unit_org();

-- Prisforslag per dag. Én åpen rad per enhet og dato.
create table public.price_suggestions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  date date not null,
  current_price numeric(12,2),
  suggested_price numeric(12,2) not null check (suggested_price > 0),
  suggested_min_stay int,
  currency text not null default 'NOK',
  source text not null default 'rules' check (source in ('rules', 'ai')),
  reasons text[] not null default '{}',
  status public.price_suggestion_status not null default 'pending',
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index price_suggestions_open_uniq on public.price_suggestions(unit_id, date) where status = 'pending';
create index price_suggestions_org_idx on public.price_suggestions(organization_id, unit_id, date);
create trigger price_suggestions_org_check before insert or update on public.price_suggestions for each row execute function public.check_unit_org();

-- Autopilot for gjestemeldinger. property_id null = standard for hele organisasjonen.
create table public.autopilot_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  mode public.autopilot_mode not null default 'off',
  min_confidence text not null default 'high' check (min_confidence in ('high', 'medium')),
  reply_delay_minutes int not null default 2 check (reply_delay_minutes between 0 and 240),
  quiet_hours_start time,                 -- f.eks. 23:00: ingen automatiske utsendelser i stille timer
  quiet_hours_end time,                   -- f.eks. 07:00
  max_auto_replies_per_day int not null default 6 check (max_auto_replies_per_day between 1 and 50),
  share_access_info_days_before int not null default 2 check (share_access_info_days_before between 0 and 30),
  signature text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index autopilot_settings_scope_uniq
  on public.autopilot_settings(organization_id, coalesce(property_id, '00000000-0000-0000-0000-000000000000'::uuid));
create trigger autopilot_settings_updated_at before update on public.autopilot_settings for each row execute function public.set_updated_at();

create or replace function public.check_autopilot_property_org()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.property_id is not null and not exists (
    select 1 from public.properties p where p.id = new.property_id and p.organization_id = new.organization_id
  ) then
    raise exception 'property_id tilhører en annen organisasjon';
  end if;
  return new;
end;
$$;
create trigger autopilot_settings_org_check before insert or update on public.autopilot_settings
  for each row execute function public.check_autopilot_property_org();

-- RLS: medlemmer leser, ledere endrer. Cron/autopilot skriver med service_role.
alter table public.pricing_settings enable row level security;
alter table public.price_suggestions enable row level security;
alter table public.autopilot_settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['pricing_settings', 'price_suggestions', 'autopilot_settings'] loop
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;
