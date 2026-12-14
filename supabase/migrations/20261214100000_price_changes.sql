-- Logg over prisendringer: hver natt som fikk ny pris eller nytt minimum netter, med begrunnelse og kilde.
-- source: manual = verten trykket «Bruk», auto = automatisk prising kjørt fra prissiden, cron = den daglige prisjobben.

create table if not exists public.price_changes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  night date not null,
  old_price numeric(12,2),
  new_price numeric(12,2),
  old_min_stay int,
  new_min_stay int,
  reasons text[] not null default '{}',
  source text not null default 'manual' check (source in ('manual', 'auto', 'cron')),
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);
create index if not exists price_changes_org_idx on public.price_changes(organization_id, changed_at desc);
create index if not exists price_changes_property_idx on public.price_changes(property_id, night);

create or replace function public.check_price_change_org()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.properties p where p.id = new.property_id and p.organization_id = new.organization_id) then
    raise exception 'property_id tilhører en annen organisasjon';
  end if;
  return new;
end;
$$;
drop trigger if exists price_changes_org_check on public.price_changes;
create trigger price_changes_org_check before insert or update on public.price_changes
  for each row execute function public.check_price_change_org();

alter table public.price_changes enable row level security;
drop policy if exists "personale leser" on public.price_changes;
create policy "personale leser" on public.price_changes for select to authenticated using (public.is_staff(organization_id));
drop policy if exists "ledere oppretter" on public.price_changes;
create policy "ledere oppretter" on public.price_changes for insert to authenticated with check (public.can_manage(organization_id));
-- Loggen endres og slettes ikke fra appen (bare når organisasjonen eller eiendommen slettes).
