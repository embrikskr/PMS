-- Regnskap, regler og lokale overnattingsavgifter (besøksbidrag).
--  * accounting_settings.compliance: dagsgrenser per eiendom og hvilke kanaler som krever inn
--    betalingen selv ({ "dayLimits": { "<property_id>": 70 }, "channelCollects": { "airbnb": true } }).
--  * local_levy_rules: lokale avgifter verten legger inn selv (kommuner/land som ikke ligger i
--    kommunelisten i appen, eller rettet startdato for en kommune i listen).
-- Kommunelisten for norsk besøksbidrag ligger i koden (src/lib/accounting/levy-registry.ts),
-- med kilde og «sist kontrollert» per kommune.

alter table public.accounting_settings
  add column if not exists compliance jsonb not null default '{}'::jsonb;

create table if not exists public.local_levy_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  municipality_code text,                       -- kommunenummer regelen gjelder (null = bare property_ids)
  property_ids uuid[] not null default '{}',    -- tom = alle eiendommer i kommunen
  kind text not null default 'percent' check (kind in ('percent', 'per_night', 'per_guest_night')),
  value numeric(12,2) not null check (value > 0), -- percent: prosent (3 = 3 %); ellers øre per natt
  valid_from date not null,
  valid_to date,
  max_nights int check (max_nights is null or max_nights between 2 and 366),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from),
  check (municipality_code is not null or cardinality(property_ids) > 0)
);
create index if not exists local_levy_rules_org_idx on public.local_levy_rules(organization_id, valid_from);

drop trigger if exists local_levy_rules_updated_at on public.local_levy_rules;
create trigger local_levy_rules_updated_at before update on public.local_levy_rules
  for each row execute function public.set_updated_at();

alter table public.local_levy_rules enable row level security;

-- Økonomi og avgifter er for eier/admin/leder i organisasjonen, som resten av regnskapet.
drop policy if exists "ledere leser" on public.local_levy_rules;
create policy "ledere leser" on public.local_levy_rules
  for select to authenticated using (public.can_manage(organization_id));
drop policy if exists "ledere oppretter" on public.local_levy_rules;
create policy "ledere oppretter" on public.local_levy_rules
  for insert to authenticated with check (public.can_manage(organization_id));
drop policy if exists "ledere endrer" on public.local_levy_rules;
create policy "ledere endrer" on public.local_levy_rules
  for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
drop policy if exists "ledere sletter" on public.local_levy_rules;
create policy "ledere sletter" on public.local_levy_rules
  for delete to authenticated using (public.can_manage(organization_id));

-- Eierportalen trenger forvalterens valuta og land (eiere er ikke medlemmer og kan ikke lese organizations).
create or replace function public.owner_portal_org_v2(p_owner uuid)
returns table (name text, org_number text, currency text, country text)
language sql stable security definer set search_path = '' as $$
  select o.name, o.org_number, o.currency, o.country
    from public.owners w join public.organizations o on o.id = w.organization_id
   where w.id = p_owner and w.id in (select public.my_owner_ids());
$$;
revoke all on function public.owner_portal_org_v2(uuid) from public, anon;
grant execute on function public.owner_portal_org_v2(uuid) to authenticated;
