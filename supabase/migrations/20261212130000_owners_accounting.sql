-- Eierhåndtering og regnskap: eieravtaler (honorar), månedlige eieroppgjør, regnskapsoppsett
-- (kontoplan/mva-koder) og logg over regnskapseksporter.
--
-- Bygger på owners (0002), expenses (0005) og organizations.vat_registered/.org_number (0001).
-- properties.municipality_code brukes for besøksbidrag. Beløp i kroner (numeric) som resten av
-- kjerneskjemaet; appen regner i øre.

-- ---------- Eiere: flere felt ----------
alter table public.owners
  add column kind text not null default 'person' check (kind in ('person', 'company')),
  add column org_number text,
  add column address text,
  add column vat_registered boolean not null default false,
  add column portal_access boolean not null default false,
  add column portal_invited_at timestamptz,
  add column archived_at timestamptz;

-- ---------- Eieravtaler ----------
create table public.owner_agreements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  owner_id uuid not null references public.owners(id) on delete cascade,
  valid_from date not null default current_date,
  valid_to date,
  model text not null default 'agent' check (model in ('agent', 'principal')),
  commission_percent numeric(5,2) not null default 20 check (commission_percent between 0 and 100),
  commission_base text not null default 'accommodation'
    check (commission_base in ('accommodation', 'accommodation_cleaning', 'gross', 'net_of_channel_fees')),
  cleaning_fee_to text not null default 'manager' check (cleaning_fee_to in ('manager', 'owner')),
  channel_fees_borne_by text not null default 'owner' check (channel_fees_borne_by in ('owner', 'manager')),
  expense_markup_percent numeric(5,2) not null default 0 check (expense_markup_percent between 0 and 100),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  recognition text not null default 'checkout' check (recognition in ('checkout', 'checkin', 'nights')),
  payout_day int not null default 10 check (payout_day between 1 and 28),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_to > valid_from),
  unique (owner_id, valid_from)
);
create index owner_agreements_org_idx on public.owner_agreements(organization_id);
create trigger owner_agreements_updated_at before update on public.owner_agreements
  for each row execute function public.set_updated_at();

-- Holder organization_id lik eierens.
create or replace function public.check_owner_ref()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.owners o where o.id = new.owner_id and o.organization_id = new.organization_id) then
    raise exception 'owner_id tilhører en annen organisasjon';
  end if;
  return new;
end;
$$;
create trigger owner_agreements_owner_check before insert or update on public.owner_agreements
  for each row execute function public.check_owner_ref();

-- ---------- Eieroppgjør ----------
create type public.owner_statement_status as enum ('draft', 'approved', 'sent', 'paid');

create table public.owner_statements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  owner_id uuid not null references public.owners(id) on delete cascade,
  period_start date not null,
  period_end date not null,                 -- eksklusiv
  status public.owner_statement_status not null default 'draft',
  currency text not null default 'NOK',
  revenue numeric(12,2) not null default 0,
  channel_fees numeric(12,2) not null default 0,
  commission numeric(12,2) not null default 0,
  commission_vat numeric(12,2) not null default 0,
  monthly_fee numeric(12,2) not null default 0,
  expenses numeric(12,2) not null default 0,
  payout numeric(12,2) not null default 0,
  payout_date date,
  snapshot jsonb,                           -- linjene slik de var ved godkjenning (låst)
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  sent_at timestamptz,
  paid_at timestamptz,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end > period_start),
  unique (owner_id, period_start)
);
create index owner_statements_org_idx on public.owner_statements(organization_id, period_start desc);
create trigger owner_statements_updated_at before update on public.owner_statements
  for each row execute function public.set_updated_at();
create trigger owner_statements_owner_check before insert or update on public.owner_statements
  for each row execute function public.check_owner_ref();

-- ---------- Regnskapsoppsett ----------
create table public.accounting_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  accounts jsonb not null default '{}'::jsonb,       -- overstyring av standard kontoplan (NS 4102)
  export_format text not null default 'tripletex' check (export_format in ('tripletex', 'fiken', 'hovedbok')),
  next_voucher int not null default 1 check (next_voucher > 0),
  updated_at timestamptz not null default now()
);
create trigger accounting_settings_updated_at before update on public.accounting_settings
  for each row execute function public.set_updated_at();

create table public.accounting_exports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  format text not null,
  period_start date not null,
  period_end date not null,
  voucher_from int,
  voucher_to int,
  entries int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index accounting_exports_org_idx on public.accounting_exports(organization_id, created_at desc);

-- ---------- RLS ----------
alter table public.owner_agreements enable row level security;
alter table public.owner_statements enable row level security;
alter table public.accounting_settings enable row level security;
alter table public.accounting_exports enable row level security;

-- Økonomi er for eier/admin/manager i organisasjonen (ikke staff/cleaner).
do $$
declare t text;
begin
  foreach t in array array['owner_agreements','owner_statements','accounting_settings','accounting_exports'] loop
    execute format('create policy "ledere leser" on public.%I for select to authenticated using (public.can_manage(organization_id))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

-- Eierportal: en eier (owners.user_id) ser egen eierpost, avtale, oppgjør som er sendt, og
-- utlegg på egne eiendommer som viderefaktureres.
create or replace function public.my_owner_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select o.id from public.owners o where o.user_id = (select auth.uid()) and o.portal_access and o.archived_at is null;
$$;
revoke all on function public.my_owner_ids() from public;
grant execute on function public.my_owner_ids() to authenticated;

create policy "eier leser seg selv" on public.owners
  for select to authenticated using (id in (select public.my_owner_ids()));
create policy "eier leser egen avtale" on public.owner_agreements
  for select to authenticated using (owner_id in (select public.my_owner_ids()));
create policy "eier leser egne oppgjør" on public.owner_statements
  for select to authenticated using (owner_id in (select public.my_owner_ids()) and status in ('sent', 'paid'));
create policy "eier leser utlegg på egne eiendommer" on public.expenses
  for select to authenticated using (
    billable_to_owner and property_id in (
      select p.id from public.properties p where p.owner_id in (select public.my_owner_ids()))
  );

-- Eier skal ikke se andre eieres data via de eksisterende «medlemmer leser»-policyene på owners:
-- eiere er ikke organisasjonsmedlemmer, så is_org_member() er false for dem.

-- Navn og org.nr. på forvalteren, for eierportalen (eiere er ikke medlemmer og kan ikke lese organizations).
create or replace function public.owner_portal_org(p_owner uuid)
returns table (name text, org_number text) language sql stable security definer set search_path = '' as $$
  select o.name, o.org_number
    from public.owners w join public.organizations o on o.id = w.organization_id
   where w.id = p_owner and w.id in (select public.my_owner_ids());
$$;
revoke all on function public.owner_portal_org(uuid) from public;
grant execute on function public.owner_portal_org(uuid) to authenticated;
