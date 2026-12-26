-- Innsjekk før ankomst: ID-sjekk med Stripe Identity (pass/førerkort/ID-kort + selfie) og
-- leiekontrakt/husregler som gjesten godtar. Verten slår det på per eiendom (eller som standard
-- for alle). Depositum ligger fra før i damage_protection_settings / deposit_holds.
--
-- Dataminimering (GDPR): vi lagrer bare om ID-en er bekreftet, når, og om navnet stemte med
-- bookingen. Ingen dokumentnummer, fødselsdato, bilder eller navn fra dokumentet. Bildene ligger
-- hos Stripe og slettes der (redact) etter oppholdet.

-- ---------- Krav per eiendom ----------
create table if not exists public.checkin_requirements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,   -- null = standard for alle
  require_id boolean not null default false,
  require_contract boolean not null default false,
  contract_text text not null default '' check (char_length(contract_text) <= 30000),
  contract_version int not null default 0 check (contract_version >= 0),
  updated_at timestamptz not null default now()
);
create unique index if not exists checkin_requirements_org_default
  on public.checkin_requirements(organization_id) where property_id is null;
create unique index if not exists checkin_requirements_property
  on public.checkin_requirements(organization_id, property_id) where property_id is not null;
drop trigger if exists checkin_requirements_updated_at on public.checkin_requirements;
create trigger checkin_requirements_updated_at before update on public.checkin_requirements
  for each row execute function public.set_updated_at();

-- Hver versjon av kontraktteksten tas vare på, så vi kan vise nøyaktig hva gjesten godtok.
create table if not exists public.checkin_contract_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  version int not null check (version > 0),
  body text not null check (char_length(body) <= 30000),
  sha256 text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists checkin_contract_versions_scope
  on public.checkin_contract_versions(organization_id, coalesce(property_id, '00000000-0000-0000-0000-000000000000'::uuid), version);

-- ---------- Status per booking ----------
create table if not exists public.guest_checkins (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  token text not null unique,                       -- tilfeldig, bare i lenken til gjesten
  id_status text not null default 'not_started'
    check (id_status in ('not_started', 'pending', 'processing', 'verified', 'failed', 'manual')),
  id_provider text check (id_provider in ('stripe_identity', 'manual')),
  id_session_id text,                               -- Stripe VerificationSession (vs_…), ingen persondata
  id_name_matches boolean,                          -- navnet på dokumentet = navnet på bookingen
  id_error text,                                    -- Stripes feilkode, f.eks. document_expired
  id_verified_at timestamptz,
  id_redacted_at timestamptz,                       -- når bildene ble slettet hos Stripe
  id_note text check (char_length(id_note) <= 500),
  contract_version int,
  contract_sha256 text,
  contract_signed_name text check (char_length(contract_signed_name) <= 120),
  contract_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create unique index if not exists guest_checkins_booking on public.guest_checkins(booking_id);
create index if not exists guest_checkins_session on public.guest_checkins(id_session_id) where id_session_id is not null;
create index if not exists guest_checkins_org on public.guest_checkins(organization_id, created_at desc);
drop trigger if exists guest_checkins_updated_at on public.guest_checkins;
create trigger guest_checkins_updated_at before update on public.guest_checkins
  for each row execute function public.set_updated_at();

-- ---------- RLS ----------
-- Skriving skjer bare fra serveren med service-rollen (gjestesiden, webhook og cron har ingen
-- innlogget bruker). Medlemmer kan lese status; bare ledere ser kravene og kontraktene.
alter table public.checkin_requirements enable row level security;
alter table public.checkin_contract_versions enable row level security;
alter table public.guest_checkins enable row level security;

drop policy if exists checkin_requirements_select on public.checkin_requirements;
create policy checkin_requirements_select on public.checkin_requirements
  for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists checkin_contract_versions_select on public.checkin_contract_versions;
create policy checkin_contract_versions_select on public.checkin_contract_versions
  for select to authenticated using (public.can_manage(organization_id));
drop policy if exists guest_checkins_select on public.guest_checkins;
create policy guest_checkins_select on public.guest_checkins
  for select to authenticated using (public.can_manage(organization_id));
