-- Eiendommer, bookbare enheter (Channex: Property -> Room Type), bilder, prisplaner og kalender (ARI).

create type public.property_type as enum ('cabin', 'apartment', 'house', 'room', 'villa', 'studio', 'other');
create type public.property_status as enum ('draft', 'active', 'inactive', 'archived');

-- Eiere (for forvaltningsselskap som leier ut for andre).
create table public.owners (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  bank_account text,
  commission_percent numeric(5,2) check (commission_percent between 0 and 100),
  user_id uuid references auth.users(id) on delete set null,   -- valgfri innlogging for eierportal
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index owners_org_idx on public.owners(organization_id);
create trigger owners_updated_at before update on public.owners for each row execute function public.set_updated_at();

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  owner_id uuid references public.owners(id) on delete set null,
  name text not null,
  internal_name text,
  type public.property_type not null default 'apartment',
  status public.property_status not null default 'draft',
  description text,
  -- Adresse
  address_line1 text,
  address_line2 text,
  postal_code text,
  city text,
  region text,
  country text not null default 'NO',
  latitude numeric(9,6),
  longitude numeric(9,6),
  municipality_code text,                 -- kommunenr. (turistskatt/overnattingsavgift)
  timezone text not null default 'Europe/Oslo',
  -- Kapasitet
  max_guests int not null default 2 check (max_guests > 0),
  bedrooms int not null default 1 check (bedrooms >= 0),
  beds int not null default 1 check (beds >= 0),
  bathrooms numeric(3,1) not null default 1 check (bathrooms >= 0),
  size_m2 int,
  -- Opphold
  check_in_time time not null default '15:00',
  check_out_time time not null default '11:00',
  min_nights int not null default 1 check (min_nights >= 1),
  -- Pris (standard, overstyres av rate_plans/unit_calendar)
  currency text not null default 'NOK',
  base_price numeric(12,2),
  weekend_price numeric(12,2),
  cleaning_fee numeric(12,2) not null default 0,
  security_deposit numeric(12,2) not null default 0,
  extra_guest_fee numeric(12,2) not null default 0,
  extra_guest_after int,
  -- Innhold for gjest / AI
  amenities text[] not null default '{}',
  house_rules text,
  pets_allowed boolean not null default false,
  smoking_allowed boolean not null default false,
  events_allowed boolean not null default false,
  wifi_name text,
  wifi_password text,
  access_instructions text,               -- nøkkelboks, kode osv.
  parking_info text,
  guidebook jsonb not null default '{}'::jsonb,   -- fritekst/seksjoner, brukes av AI-svar
  cover_image_url text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index properties_org_idx on public.properties(organization_id);
create index properties_owner_idx on public.properties(owner_id);
create trigger properties_updated_at before update on public.properties for each row execute function public.set_updated_at();

create table public.property_photos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  url text not null,
  storage_path text,
  caption text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index property_photos_property_idx on public.property_photos(property_id, position);

-- Bookbar enhet. En hytte = én enhet; et leilighetsbygg kan ha flere.
create table public.units (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  code text,                              -- f.eks. "A2"
  max_guests int check (max_guests > 0),  -- null = arv fra eiendom
  bedrooms int,
  beds int,
  count int not null default 1 check (count >= 1),   -- antall like rom av denne typen (Channex room type)
  is_active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index units_org_idx on public.units(organization_id);
create index units_property_idx on public.units(property_id);
create trigger units_updated_at before update on public.units for each row execute function public.set_updated_at();

-- Prisplaner (Channex: Rate Plan).
create table public.rate_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  name text not null default 'Standard',
  currency text not null default 'NOK',
  base_price numeric(12,2) not null default 0,
  min_stay int not null default 1,
  max_stay int,
  cancellation_policy text not null default 'moderate',
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rate_plans_unit_idx on public.rate_plans(unit_id);
create index rate_plans_org_idx on public.rate_plans(organization_id);
create unique index rate_plans_one_default on public.rate_plans(unit_id) where is_default;
create trigger rate_plans_updated_at before update on public.rate_plans for each row execute function public.set_updated_at();

-- Dagspris og tilgjengelighet per enhet (ARI). Fravær av rad = standardverdier.
create table public.unit_calendar (
  unit_id uuid not null references public.units(id) on delete cascade,
  date date not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  rate_plan_id uuid references public.rate_plans(id) on delete cascade,
  price numeric(12,2),
  min_stay int,
  max_stay int,
  closed boolean not null default false,
  closed_to_arrival boolean not null default false,
  closed_to_departure boolean not null default false,
  availability int,                       -- null = enhetens count minus bookinger
  note text,
  updated_at timestamptz not null default now(),
  primary key (unit_id, date)
);
create index unit_calendar_org_date_idx on public.unit_calendar(organization_id, date);
create trigger unit_calendar_updated_at before update on public.unit_calendar for each row execute function public.set_updated_at();

-- Sikrer at organization_id på barn alltid matcher forelder (hindrer krysskobling mellom leietakere).
create or replace function public.check_unit_org()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'units' then
    if not exists (select 1 from public.properties p where p.id = new.property_id and p.organization_id = new.organization_id) then
      raise exception 'property_id tilhører en annen organisasjon';
    end if;
  elsif tg_table_name = 'property_photos' then
    if not exists (select 1 from public.properties p where p.id = new.property_id and p.organization_id = new.organization_id) then
      raise exception 'property_id tilhører en annen organisasjon';
    end if;
  else
    if not exists (select 1 from public.units u where u.id = new.unit_id and u.organization_id = new.organization_id) then
      raise exception 'unit_id tilhører en annen organisasjon';
    end if;
  end if;
  return new;
end;
$$;
create trigger units_org_check before insert or update on public.units for each row execute function public.check_unit_org();
create trigger property_photos_org_check before insert or update on public.property_photos for each row execute function public.check_unit_org();
create trigger rate_plans_org_check before insert or update on public.rate_plans for each row execute function public.check_unit_org();
create trigger unit_calendar_org_check before insert or update on public.unit_calendar for each row execute function public.check_unit_org();

-- Ny eiendom får automatisk én enhet og en standard prisplan, så enkle hytter "bare virker".
create or replace function public.handle_new_property()
returns trigger language plpgsql security definer set search_path = '' as $$
declare new_unit uuid;
begin
  insert into public.units (organization_id, property_id, name, max_guests)
  values (new.organization_id, new.id, new.name, new.max_guests)
  returning id into new_unit;
  insert into public.rate_plans (organization_id, unit_id, name, currency, base_price, min_stay, is_default)
  values (new.organization_id, new_unit, 'Standard', new.currency, coalesce(new.base_price, 0), new.min_nights, true);
  return new;
end;
$$;
create trigger properties_default_unit after insert on public.properties
  for each row when (coalesce((current_setting('fjordly.skip_default_unit', true)), '') <> 'on')
  execute function public.handle_new_property();

-- RLS
alter table public.owners enable row level security;
alter table public.properties enable row level security;
alter table public.property_photos enable row level security;
alter table public.units enable row level security;
alter table public.rate_plans enable row level security;
alter table public.unit_calendar enable row level security;

do $$
declare t text;
begin
  foreach t in array array['owners','properties','property_photos','units','rate_plans','unit_calendar'] loop
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

-- Eiere (eierportal) kan lese egne eiendommer.
create policy "eier leser egne eiendommer" on public.properties
  for select to authenticated using (
    owner_id in (select o.id from public.owners o where o.user_id = (select auth.uid()))
  );
