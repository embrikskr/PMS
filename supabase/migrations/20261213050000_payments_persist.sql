-- Betaling lagres i databasen: manglende kolonner for PaymentStore, avbestillingsregler per
-- organisasjon/eiendom, skadegebyr/depositum og kortreservasjoner (deposit_holds).
-- Avhenger av 20261212120000_payments.sql. Skrives av serveren med service_role; RLS under gjelder
-- for lesing/endring med brukerens egen sesjon.

-- ---------- Betalingsoppsett: fakturaopplysninger og avgiftsoppsett ----------
alter table public.payment_accounts
  add column if not exists org_number text,
  add column if not exists address text,
  add column if not exists email text,
  add column if not exists municipality_code text,     -- standard kommune for besøksbidrag
  add column if not exists swish_payee_alias text;

-- ---------- Gjestebetalinger ----------
alter table public.payments
  add column if not exists cancellation_policy_id text,          -- regelen som gjaldt ved kjøp
  add column if not exists protection jsonb,                     -- { damageFee, deposit: { amount, holdDaysBefore, releaseDaysAfter } }
  add column if not exists guest_lang text,
  add column if not exists send_receipt boolean not null default true,
  add column if not exists receipt_sent_at timestamptz,
  add column if not exists stripe_customer_id text,              -- lagret kort for depositum
  add column if not exists stripe_payment_method_id text;

-- Webhooks: en hendelse er ferdig behandlet først når processed_at er satt. Feiler behandlingen,
-- slettes raden slik at leverandørens nye forsøk behandles.
-- Eldre hendelser regnes som behandlet, men bare første gang kolonnen legges til (ellers ville en
-- ny kjøring av migrasjonen merke hendelser som er under behandling som ferdige).
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'payment_events' and column_name = 'processed_at'
  ) then
    alter table public.payment_events add column processed_at timestamptz;
    update public.payment_events set processed_at = received_at where processed_at is null;
  end if;
end $$;

-- ---------- Avbestillingsregler ----------
-- property_id null = organisasjonens standard. Rad med property_id overstyrer for den eiendommen.
create table if not exists public.cancellation_policy_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  policy_id text not null check (policy_id in ('fleksibel', 'moderat', 'streng', 'ingen_refusjon')),
  updated_at timestamptz not null default now()
);
create unique index if not exists cancellation_policy_org_default
  on public.cancellation_policy_settings(organization_id) where property_id is null;
create unique index if not exists cancellation_policy_property
  on public.cancellation_policy_settings(organization_id, property_id) where property_id is not null;

-- ---------- Skadegebyr / depositum ----------
create table if not exists public.damage_protection_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  mode text not null default 'none' check (mode in ('none', 'fee', 'deposit')),
  fee_minor bigint not null default 0 check (fee_minor >= 0),
  deposit_minor bigint not null default 0 check (deposit_minor >= 0),
  hold_days_before int not null default 2 check (hold_days_before between 0 and 6),
  release_days_after int not null default 3 check (release_days_after between 0 and 14),
  updated_at timestamptz not null default now()
);
create unique index if not exists damage_protection_org_default
  on public.damage_protection_settings(organization_id) where property_id is null;
create unique index if not exists damage_protection_property
  on public.damage_protection_settings(organization_id, property_id) where property_id is not null;

-- Depositum som reservasjon på gjestens kort (Stripe PaymentIntent med manuell capture).
create table if not exists public.deposit_holds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'held', 'released', 'captured', 'failed', 'cancelled')),
  currency text not null check (char_length(currency) = 3),
  amount_minor bigint not null check (amount_minor > 0),
  captured_minor bigint not null default 0 check (captured_minor >= 0 and captured_minor <= amount_minor),
  capture_reason text,
  guest_name text not null,
  property_name text not null,
  check_in date not null,
  check_out date not null,
  hold_on date not null,                   -- når reservasjonen legges på kortet
  release_on date not null,                -- når den frigis hvis verten ikke har trukket
  held_at timestamptz,
  stripe_customer_id text,
  stripe_payment_method_id text,
  stripe_payment_intent_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deposit_holds_org_idx on public.deposit_holds(organization_id, check_in);
create index if not exists deposit_holds_due_idx on public.deposit_holds(status, hold_on, release_on);
create unique index if not exists deposit_holds_payment_idx on public.deposit_holds(payment_id) where payment_id is not null;
drop trigger if exists deposit_holds_updated_at on public.deposit_holds;
create trigger deposit_holds_updated_at before update on public.deposit_holds
  for each row execute function public.set_updated_at();

-- ---------- RLS ----------
-- Betalingsdata: bare ledere (eier/admin/leder), som payments. Vaskere og personale slipper ikke inn.
alter table public.cancellation_policy_settings enable row level security;
alter table public.damage_protection_settings enable row level security;
alter table public.deposit_holds enable row level security;

do $$
declare t text;
begin
  foreach t in array array['cancellation_policy_settings', 'damage_protection_settings', 'deposit_holds']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.can_manage(organization_id))', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t || '_write', t);
  end loop;
end $$;

-- Én kvittering/faktura per betaling (webhook og kvitteringsside kan komme samtidig).
create unique index if not exists invoices_one_per_payment
  on public.invoices(payment_id) where payment_id is not null and kind <> 'credit_note';
