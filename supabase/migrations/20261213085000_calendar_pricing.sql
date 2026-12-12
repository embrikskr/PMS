-- Vertens egne arrangementer og datoer for prising (prismotoren kjenner ingen andre arrangementer).
-- property_id null = gjelder alle eiendommer i organisasjonen.

create table if not exists public.pricing_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  starts_on date not null,
  ends_on date not null,
  adjust_pct numeric(6,2) not null check (adjust_pct between -80 and 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (starts_on <= ends_on)
);
create index if not exists pricing_events_org_idx on public.pricing_events(organization_id, starts_on);

-- Hindrer at et arrangement peker på en eiendom i en annen organisasjon.
create or replace function public.check_pricing_event_org()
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
drop trigger if exists pricing_events_org_check on public.pricing_events;
create trigger pricing_events_org_check before insert or update on public.pricing_events
  for each row execute function public.check_pricing_event_org();

alter table public.pricing_events enable row level security;

drop policy if exists "medlemmer leser" on public.pricing_events;
drop policy if exists "personale leser" on public.pricing_events;
create policy "personale leser" on public.pricing_events for select to authenticated using (public.is_staff(organization_id));
drop policy if exists "ledere oppretter" on public.pricing_events;
create policy "ledere oppretter" on public.pricing_events for insert to authenticated with check (public.can_manage(organization_id));
drop policy if exists "ledere endrer" on public.pricing_events;
create policy "ledere endrer" on public.pricing_events for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
drop policy if exists "ledere sletter" on public.pricing_events;
create policy "ledere sletter" on public.pricing_events for delete to authenticated using (public.can_manage(organization_id));
