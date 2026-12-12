-- Gjester og bookinger.

create type public.channel_id as enum ('airbnb', 'booking', 'vrbo', 'expedia', 'google', 'direct', 'other');
create type public.booking_status as enum ('inquiry', 'pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show');
create type public.booking_kind as enum ('reservation', 'block', 'owner_stay');
create type public.booking_source as enum ('manual', 'ical', 'channex', 'api', 'website');

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  first_name text,
  last_name text,
  full_name text generated always as (nullif(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), '')) stored,
  email extensions.citext,
  phone text,
  country text,
  language text,
  city text,
  date_of_birth date,
  id_document_verified boolean not null default false,
  notes text,
  tags text[] not null default '{}',
  marketing_consent boolean not null default false,
  is_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guests_org_idx on public.guests(organization_id);
create index guests_org_email_idx on public.guests(organization_id, email);
create trigger guests_updated_at before update on public.guests for each row execute function public.set_updated_at();

create or replace function public.generate_confirmation_code()
returns text language sql volatile set search_path = '' as $$
  select 'FJ' || upper(substr(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/=0O1Il', ''), 1, 7));
$$;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  guest_id uuid references public.guests(id) on delete set null,
  rate_plan_id uuid references public.rate_plans(id) on delete set null,
  confirmation_code text not null unique default public.generate_confirmation_code(),
  kind public.booking_kind not null default 'reservation',
  status public.booking_status not null default 'confirmed',
  channel public.channel_id not null default 'direct',
  source public.booking_source not null default 'manual',
  external_ref text,                      -- reservasjons-ID hos kanalen / iCal UID
  check_in date not null,
  check_out date not null,
  nights int generated always as (check_out - check_in) stored,
  stay daterange generated always as (daterange(check_in, check_out, '[)')) stored,
  arrival_time time,
  departure_time time,
  adults int not null default 1 check (adults >= 0),
  children int not null default 0 check (children >= 0),
  infants int not null default 0 check (infants >= 0),
  pets int not null default 0 check (pets >= 0),
  -- Beløp (i booking-valuta)
  currency text not null default 'NOK',
  accommodation_amount numeric(12,2) not null default 0,
  cleaning_fee numeric(12,2) not null default 0,
  extra_fees numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  channel_commission numeric(12,2) not null default 0,
  payout_amount numeric(12,2),            -- det utleier faktisk får
  paid_amount numeric(12,2) not null default 0,
  security_deposit numeric(12,2) not null default 0,
  guest_note text,
  internal_note text,
  raw jsonb,                              -- rådata fra kanal
  booked_at timestamptz not null default now(),
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index bookings_org_checkin_idx on public.bookings(organization_id, check_in);
create index bookings_unit_stay_idx on public.bookings using gist (unit_id, stay);
create index bookings_property_idx on public.bookings(property_id);
create index bookings_guest_idx on public.bookings(guest_id);
create unique index bookings_external_ref_uniq on public.bookings(organization_id, channel, external_ref) where external_ref is not null;
create trigger bookings_updated_at before update on public.bookings for each row execute function public.set_updated_at();

-- Holder organization_id/property_id konsistente med enheten.
create or replace function public.check_booking_refs()
returns trigger language plpgsql set search_path = '' as $$
declare u record;
begin
  select organization_id, property_id into u from public.units where id = new.unit_id;
  if u.organization_id is distinct from new.organization_id then
    raise exception 'unit_id tilhører en annen organisasjon';
  end if;
  new.property_id := u.property_id;
  if new.guest_id is not null and not exists (
    select 1 from public.guests g where g.id = new.guest_id and g.organization_id = new.organization_id) then
    raise exception 'guest_id tilhører en annen organisasjon';
  end if;
  if new.status = 'cancelled' and new.cancelled_at is null then new.cancelled_at := now(); end if;
  if new.status = 'confirmed' and new.confirmed_at is null then new.confirmed_at := now(); end if;
  return new;
end;
$$;
create trigger bookings_refs_check before insert or update on public.bookings
  for each row execute function public.check_booking_refs();

-- Er enheten ledig i perioden? (Overlapp stoppes ikke av en constraint: kanalsynk må kunne lagre
-- dobbeltbookinger og flagge dem. Bruk denne ved manuelle/direkte bookinger.)
create or replace function public.unit_is_available(p_unit uuid, p_check_in date, p_check_out date, p_ignore_booking uuid default null)
returns boolean language sql stable set search_path = '' as $$
  select (
    select count(*) from public.bookings b
     where b.unit_id = p_unit
       and b.stay && daterange(p_check_in, p_check_out, '[)')
       and b.status not in ('cancelled', 'no_show', 'inquiry')
       and (p_ignore_booking is null or b.id <> p_ignore_booking)
  ) < (select count from public.units where id = p_unit)
  and not exists (
    select 1 from public.unit_calendar c
     where c.unit_id = p_unit and c.date >= p_check_in and c.date < p_check_out and c.closed
  );
$$;

alter table public.guests enable row level security;
alter table public.bookings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['guests','bookings'] loop
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy "personale oppretter" on public.%I for insert to authenticated with check (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "personale endrer" on public.%I for update to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[])) with check (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

create policy "eier leser bookinger på egne eiendommer" on public.bookings
  for select to authenticated using (
    property_id in (select p.id from public.properties p join public.owners o on o.id = p.owner_id
                    where o.user_id = (select auth.uid()))
  );
