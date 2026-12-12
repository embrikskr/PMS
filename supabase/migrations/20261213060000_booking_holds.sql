-- Direktebooking: midlertidige reservasjoner (hold) som utløper, og sperre mot dobbeltbooking.
--
-- 1) booking_holds: én rad per direktebooking fra bookingsiden. Holder utløpstid, gjestens språk,
--    aksept av vilkår, avbestillingsregel og hvilke e-poster som er sendt (idempotens).
-- 2) bookings_guard_overlap: to samtidige reservasjoner av samme natt kan aldri begge lykkes.
--    Triggeren låser enheten, rydder utløpte hold i samme transaksjon og avviser overlapp.

create table if not exists public.booking_holds (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  booking_code text not null,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  site_slug text not null,
  check_in date not null,
  check_out date not null,
  -- active: venter på betaling. confirmed: betalt. released: betaling avbrutt. expired: ikke betalt i tide.
  -- refund_needed: betalt etter utløp og datoene var tatt (verten må refundere).
  status text not null default 'active' check (status in ('active', 'confirmed', 'released', 'expired', 'refund_needed')),
  expires_at timestamptz not null,
  payment_id text,
  guest_name text not null,
  guest_email text not null,
  guest_phone text,
  guests int not null default 1,
  lang text not null default 'nb',
  ip_hash text,
  terms_accepted_at timestamptz not null,
  policy_id text not null,
  total_minor bigint not null default 0,
  paid_minor bigint not null default 0,
  currency text not null default 'NOK',
  quote jsonb,
  portal_token text not null unique,
  confirmation_sent_at timestamptz,
  host_notified_at timestamptz,
  refund_alert_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in)
);
create index if not exists booking_holds_active_idx on public.booking_holds (status, expires_at);
create index if not exists booking_holds_property_idx on public.booking_holds (property_id, status);
create index if not exists booking_holds_org_idx on public.booking_holds (organization_id, status);
create index if not exists booking_holds_ip_idx on public.booking_holds (ip_hash) where status = 'active';

drop trigger if exists booking_holds_updated_at on public.booking_holds;
create trigger booking_holds_updated_at before update on public.booking_holds
  for each row execute function public.set_updated_at();

-- Bare serveren (service role) skriver og leser i praksis. Raden har gjestens kontaktinfo, beløp og
-- portal_token (nøkkelen til gjestens bookingside), så lesing med egen sesjon er bare for ledere.
alter table public.booking_holds enable row level security;
drop policy if exists "medlemmer leser" on public.booking_holds;
drop policy if exists "ledere leser" on public.booking_holds;
create policy "ledere leser" on public.booking_holds for select to authenticated
  using (public.can_manage(organization_id));

-- ---------------------------------------------------------------------------
-- Sperre mot dobbeltbooking
-- ---------------------------------------------------------------------------
-- Gjelder bookinger som holder plass (pending, confirmed, checked_in). Kanalbookinger (iCal/Channex)
-- er fakta fra kanalen og slippes alltid inn (overlapp der håndteres i booking_conflicts), men de tar
-- samme lås, så en direktebooking som kommer samtidig ser dem.
create or replace function public.bookings_guard_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  holds_dates constant public.booking_status[] := array['pending', 'confirmed', 'checked_in']::public.booking_status[];
begin
  if not (new.status = any (holds_dates)) then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and old.status = any (holds_dates)
     and new.unit_id = old.unit_id
     and new.check_in = old.check_in
     and new.check_out = old.check_out then
    return new; -- f.eks. pending -> confirmed når betalingen kommer: samme netter, ingen ny sjekk
  end if;

  -- Én om gangen per enhet, til transaksjonen er ferdig.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.unit_id::text, 7421));

  if new.source in ('ical', 'channex') then
    return new;
  end if;

  -- Utløpte, ubetalte hold som står i veien for de nye datoene frigis i samme transaksjon, så de aldri blokkerer.
  with gone as (
    update public.booking_holds h
       set status = 'expired'
      from public.bookings b
     where b.id = h.booking_id
       and b.unit_id = new.unit_id
       and b.id <> new.id
       and h.status = 'active'
       and h.expires_at <= pg_catalog.now()
       and pg_catalog.daterange(b.check_in, b.check_out, '[)') && pg_catalog.daterange(new.check_in, new.check_out, '[)')
    returning h.booking_id
  )
  update public.bookings b
     set status = 'cancelled', cancellation_reason = 'Betalingen ble ikke fullført i tide'
    from gone
   where b.id = gone.booking_id and b.status = 'pending';

  if exists (
    select 1
      from public.bookings b
     where b.unit_id = new.unit_id
       and b.id <> new.id
       and b.status = any (holds_dates)
       and pg_catalog.daterange(b.check_in, b.check_out, '[)') && pg_catalog.daterange(new.check_in, new.check_out, '[)')
  ) then
    raise exception 'booking overlap: datoene er allerede opptatt' using errcode = '23P01';
  end if;
  return new;
end;
$$;

revoke all on function public.bookings_guard_overlap() from public, anon, authenticated;

drop trigger if exists bookings_guard_overlap on public.bookings;
create trigger bookings_guard_overlap
  before insert or update of status, check_in, check_out, unit_id on public.bookings
  for each row execute function public.bookings_guard_overlap();
