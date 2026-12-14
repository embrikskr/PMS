-- Betaling og fakturering: gjestebetalinger (Vipps MobilePay, Stripe), refusjoner, fakturaer og
-- kreditnotaer, abonnement for verter (Stripe Billing) og betalingsoppsett per organisasjon.
--
-- Beløp lagres som heltall i minste enhet (øre/cent) i kolonner som slutter på _minor, slik
-- Stripe og Vipps bruker dem. bookings.paid_amount (numeric, kroner) oppdateres fra payments.
--
-- Avgiftsgrunnlag hentes fra eksisterende kolonner: organizations.vat_registered og .country,
-- properties.municipality_code (besøksbidrag). Ingen egen tax_settings-tabell.
-- Avhenger av 20261212000001–7 (organizations, properties, bookings, is_org_member, can_manage).

create type public.payment_provider as enum ('stripe', 'vipps', 'swish', 'demo', 'manual');
create type public.payment_status as enum (
  'requires_payment', 'pending', 'authorized', 'paid', 'partially_refunded', 'refunded',
  'cancelled', 'failed', 'expired'
);
create type public.invoice_kind as enum ('invoice', 'receipt', 'credit_note');
create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused'
);

-- ---------- Betalingsoppsett per organisasjon ----------
create table public.payment_accounts (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  legal_name text,                         -- navn på faktura hvis ulikt organizations.name
  bank_account text,                       -- vises på faktura
  prices_include_vat boolean not null default true,
  stripe_account_id text unique,           -- Stripe Connect (Express)
  stripe_charges_enabled boolean not null default false,
  vipps_msn text check (vipps_msn ~ '^\d{5,7}$'),  -- salgsenhet; Northyhost bruker partnernøkler
  invoice_prefix text not null default 'F' check (invoice_prefix ~ '^[A-Z0-9]{1,6}$'),
  next_invoice_number int not null default 1001 check (next_invoice_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger payment_accounts_updated_at before update on public.payment_accounts
  for each row execute function public.set_updated_at();

-- ---------- Gjestebetalinger ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  provider public.payment_provider,        -- null til gjesten har valgt
  status public.payment_status not null default 'requires_payment',
  currency text not null check (char_length(currency) = 3),
  amount_minor bigint not null check (amount_minor > 0),
  authorized_minor bigint not null default 0 check (authorized_minor >= 0),
  captured_minor bigint not null default 0 check (captured_minor >= 0),
  refunded_minor bigint not null default 0 check (refunded_minor >= 0 and refunded_minor <= captured_minor),
  application_fee_minor bigint not null default 0 check (application_fee_minor >= 0),
  description text not null,
  guest_name text not null,
  guest_email text,
  guest_phone text,
  stay jsonb not null,                     -- eiendom, datoer, netter, gjester, bilde
  quote jsonb not null,                    -- prislinjer med mva og besøksbidrag (StayQuote)
  provider_reference text,                 -- Vipps-referanse eller Stripe Checkout Session
  provider_payment_id text,                -- Stripe PaymentIntent
  redirect_url text,
  expires_at timestamptz,
  paid_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_org_idx on public.payments(organization_id, created_at desc);
create index payments_booking_idx on public.payments(booking_id);
create unique index payments_provider_ref_idx on public.payments(provider, provider_reference)
  where provider_reference is not null;
create index payments_provider_payment_idx on public.payments(provider_payment_id)
  where provider_payment_id is not null;
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Webhook- og hendelseslogg. Unik per leverandør + ekstern id gjør webhooks idempotente.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete cascade,
  provider public.payment_provider not null,
  type text not null,
  external_id text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  unique (provider, external_id)
);
create index payment_events_payment_idx on public.payment_events(payment_id, received_at);

-- ---------- Fakturaer, kvitteringer og kreditnotaer ----------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  kind public.invoice_kind not null,
  credits_invoice_id uuid references public.invoices(id) on delete restrict,
  number text not null,
  issue_date date not null default current_date,
  due_date date,
  currency text not null,
  seller jsonb not null,                   -- navn, org.nr., MVA, adresse, konto (snapshot)
  buyer jsonb not null,
  net_minor bigint not null,
  vat_minor bigint not null,
  gross_minor bigint not null,
  vat_by_rate jsonb not null,              -- [{rate, net, vat}]
  vat_label text not null default 'MVA',
  paid_minor bigint not null default 0,
  note text,
  created_at timestamptz not null default now(),
  unique (organization_id, number),
  check ((kind = 'credit_note') = (credits_invoice_id is not null))
);
create index invoices_org_idx on public.invoices(organization_id, issue_date desc);
create index invoices_payment_idx on public.invoices(payment_id);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  position int not null,
  description text not null,
  quantity numeric(10,2) not null default 1,
  unit_net_minor bigint not null,
  net_minor bigint not null,
  vat_rate numeric(5,4) not null check (vat_rate >= 0 and vat_rate < 1),
  vat_minor bigint not null,
  gross_minor bigint not null,
  unique (invoice_id, position)
);

-- Fakturaer er bokføringsbilag: de skal ikke endres eller slettes, bare krediteres.
create or replace function public.prevent_invoice_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Fakturaer kan ikke slettes. Lag en kreditnota.';
  end if;
  if (new.number, new.net_minor, new.vat_minor, new.gross_minor, new.issue_date)
     is distinct from (old.number, old.net_minor, old.vat_minor, old.gross_minor, old.issue_date) then
    raise exception 'Fakturaer kan ikke endres. Lag en kreditnota.';
  end if;
  return new;
end;
$$;
create trigger invoices_immutable before update or delete on public.invoices
  for each row execute function public.prevent_invoice_change();

-- Atomisk fakturanummer per organisasjon.
create or replace function public.next_invoice_number(org uuid, kind public.invoice_kind)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
  prefix text;
begin
  insert into public.payment_accounts (organization_id) values (org)
    on conflict (organization_id) do nothing;
  update public.payment_accounts
     set next_invoice_number = next_invoice_number + 1
   where organization_id = org
  returning next_invoice_number - 1, invoice_prefix into n, prefix;
  return case kind when 'credit_note' then 'K' when 'receipt' then 'Q' else prefix end || '-' || n;
end;
$$;
revoke all on function public.next_invoice_number(uuid, public.invoice_kind) from public, anon, authenticated;

-- ---------- Refusjoner ----------
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  provider_refund_id text,
  credit_note_id uuid references public.invoices(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds(payment_id);

-- ---------- Egne priser (tilbud) ----------
-- Bare 1–3 enheter har fast, selvbetjent pris. Større bedrifter ber om tilbud og får egen pris
-- som Northyhost-admin setter. Tilbud skrives kun av serveren (service_role).
create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  units int not null check (units > 0),
  contact_name text not null,
  email text not null,
  phone text,
  message text,
  status text not null default 'new' check (status in ('new', 'offered', 'closed')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index quote_requests_status_idx on public.quote_requests(status, created_at desc);

create table public.billing_offers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_name text not null,
  plan public.subscription_plan not null check (plan in ('pro', 'business')),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'withdrawn', 'expired')),
  pricing text not null check (pricing in ('per_unit', 'flat')),
  amount_minor bigint not null check (amount_minor > 0),   -- ekskl. mva, per periode (og per enhet ved per_unit)
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year')),
  units int not null check (units > 0),
  direct_booking_fee_bps int check (direct_booking_fee_bps between 0 and 1000),
  trial_days int not null default 0 check (trial_days between 0 and 60),
  note text,
  valid_until date,
  stripe_price_id text,
  created_by text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index billing_offers_org_idx on public.billing_offers(organization_id, created_at desc);
-- Maks ett åpent tilbud per kunde.
create unique index billing_offers_one_open on public.billing_offers(organization_id) where status = 'sent';

-- ---------- Abonnement for verter (Stripe Billing) ----------
create table public.subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan public.subscription_plan not null default 'trial',
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year')),
  status public.subscription_status not null default 'trialing',
  units int not null default 0 check (units >= 0),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_ends_at timestamptz,
  offer_id uuid references public.billing_offers(id) on delete set null,
  direct_booking_fee_bps int check (direct_booking_fee_bps between 0 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- organizations.plan og trial_ends_at følger abonnementet.
create or replace function public.sync_org_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.organizations
     set plan = new.plan, trial_ends_at = new.trial_ends_at
   where id = new.organization_id
     and (plan, trial_ends_at) is distinct from (new.plan, new.trial_ends_at);
  return new;
end;
$$;
create trigger subscriptions_sync_org after insert or update of plan, trial_ends_at on public.subscriptions
  for each row execute function public.sync_org_plan();

-- bookings.paid_amount følger sum av trukne minus refunderte betalinger.
create or replace function public.sync_booking_paid_amount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b uuid := coalesce(new.booking_id, old.booking_id);
begin
  if b is null then return coalesce(new, old); end if;
  update public.bookings
     set paid_amount = coalesce((
       select sum(captured_minor - refunded_minor) / 100.0
         from public.payments where booking_id = b
     ), 0)
   where id = b;
  return coalesce(new, old);
end;
$$;
create trigger payments_sync_booking after insert or update of captured_minor, refunded_minor, booking_id
  or delete on public.payments
  for each row execute function public.sync_booking_paid_amount();

-- ---------- RLS ----------
-- Lesing: alle medlemmer. Endring fra appen: owner/admin/manager. Webhooks skriver med service_role.
alter table public.payment_accounts enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.refunds enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_offers enable row level security;
alter table public.quote_requests enable row level security;

do $$
declare t text;
begin
  foreach t in array array['payment_accounts','payments','invoices','invoice_lines','refunds','subscriptions','billing_offers','quote_requests'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select', t);
  end loop;
  foreach t in array array['payment_accounts','payments','refunds'] loop
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t || '_update', t);
  end loop;
end;
$$;
-- payment_events: bare managere ser loggen; kun service_role skriver.
create policy payment_events_select on public.payment_events for select to authenticated
  using (organization_id is not null and public.can_manage(organization_id));
-- Kunden kan be om tilbud for sin egen organisasjon.
create policy quote_requests_insert on public.quote_requests for insert to authenticated
  with check (public.can_manage(organization_id));
-- invoices, invoice_lines, subscriptions og billing_offers skrives bare av serveren (service_role), aldri direkte fra klienten.
