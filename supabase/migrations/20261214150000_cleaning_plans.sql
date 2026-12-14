-- Sjekklistemaler per rom med «bilde påkrevd», og fast vedlikehold som gjentar seg (pipe, filter, røykvarslere).
-- Skrives av serveren (service-rollen) fra /app/oppgaver; ledere kan også lese og endre direkte (RLS).
-- Sjekklistepunktene på oppgavene (tasks.checklist, jsonb) får valgfrie felt: room, photo, photoIds.

create table if not exists public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  -- Samme navn som i appen: Vask, Vedlikehold, Inspeksjon, Brøyting, Påfyll, Innsjekk, Annet.
  task_type text not null default 'Vask',
  -- Tom liste = alle eiendommer. En mal for én eiendom vinner over en felles.
  property_ids text[] not null default '{}',
  -- [{ name, items: [{ label, photo }] }]
  rooms jsonb not null default '[]'::jsonb check (jsonb_typeof(rooms) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists checklist_templates_org_idx on public.checklist_templates(organization_id, task_type);

create table if not exists public.maintenance_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  task_type text not null default 'Vedlikehold',
  property_ids text[] not null default '{}',
  every integer not null default 1 check (every between 1 and 100),
  unit text not null default 'måned' check (unit in ('uke', 'måned', 'år')),
  start_on date not null,
  lead_days integer not null default 14 check (lead_days between 0 and 90),
  assignee text,
  -- [{ label, photo }]
  checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  active boolean not null default true,
  -- Siste frist det er laget oppgave for, per eiendom: { "<property_id>": "2027-01-15" }
  last_due jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists maintenance_plans_org_idx on public.maintenance_plans(organization_id) where active;

alter table public.checklist_templates enable row level security;
alter table public.maintenance_plans enable row level security;

do $$
declare t text;
begin
  foreach t in array array['checklist_templates', 'maintenance_plans'] loop
    execute format('drop policy if exists "personale leser" on public.%I', t);
    execute format('drop policy if exists "ledere oppretter" on public.%I', t);
    execute format('drop policy if exists "ledere endrer" on public.%I', t);
    execute format('drop policy if exists "ledere sletter" on public.%I', t);
    execute format('create policy "personale leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;
