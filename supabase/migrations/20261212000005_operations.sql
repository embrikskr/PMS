-- Drift: oppgaver (vask, vedlikehold), anmeldelser og utgifter.

create type public.task_type as enum ('cleaning', 'maintenance', 'inspection', 'check_in', 'check_out', 'laundry', 'restock', 'other');
create type public.task_status as enum ('todo', 'in_progress', 'done', 'cancelled');
create type public.task_priority as enum ('low', 'normal', 'high', 'urgent');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  type public.task_type not null default 'cleaning',
  title text not null,
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'normal',
  due_at timestamptz,
  starts_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  assignee_name text,                     -- ekstern vasker uten innlogging
  checklist jsonb not null default '[]'::jsonb,   -- [{label, done}]
  photos jsonb not null default '[]'::jsonb,
  cost numeric(12,2),
  currency text not null default 'NOK',
  auto_created boolean not null default false,
  completed_at timestamptz,
  completed_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_org_due_idx on public.tasks(organization_id, due_at);
create index tasks_assigned_idx on public.tasks(assigned_to, status);
create index tasks_booking_idx on public.tasks(booking_id);
create trigger tasks_updated_at before update on public.tasks for each row execute function public.set_updated_at();

create or replace function public.handle_task_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := coalesce(new.completed_at, now());
    new.completed_by := coalesce(new.completed_by, auth.uid());
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;
create trigger tasks_status before insert or update on public.tasks for each row execute function public.handle_task_status();

-- Automatisk vaskeoppgave ved bekreftet booking (styres av organizations.settings->>'auto_cleaning_tasks').
create or replace function public.handle_booking_cleaning_task()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  co_time time;
  tz text;
begin
  if new.kind <> 'reservation' then return new; end if;
  if coalesce((select (settings ->> 'auto_cleaning_tasks')::boolean from public.organizations where id = new.organization_id), true) is not true then
    return new;
  end if;
  if new.status in ('confirmed', 'checked_in') and (tg_op = 'INSERT' or old.status not in ('confirmed', 'checked_in')) then
    if not exists (select 1 from public.tasks where booking_id = new.id and type = 'cleaning') then
      select check_out_time, timezone into co_time, tz from public.properties where id = new.property_id;
      insert into public.tasks (organization_id, property_id, unit_id, booking_id, type, title, due_at, auto_created)
      values (new.organization_id, new.property_id, new.unit_id, new.id, 'cleaning', 'Vask etter utsjekk',
              (new.check_out + coalesce(co_time, '11:00')) at time zone coalesce(tz, 'Europe/Oslo'), true);
    end if;
  elsif new.status in ('cancelled', 'no_show') then
    update public.tasks set status = 'cancelled' where booking_id = new.id and auto_created and status = 'todo';
  elsif tg_op = 'UPDATE' and new.check_out <> old.check_out then
    select check_out_time, timezone into co_time, tz from public.properties where id = new.property_id;
    update public.tasks set due_at = (new.check_out + coalesce(co_time, '11:00')) at time zone coalesce(tz, 'Europe/Oslo')
     where booking_id = new.id and auto_created and type = 'cleaning' and status = 'todo';
  end if;
  return new;
end;
$$;
create trigger bookings_cleaning_task after insert or update on public.bookings
  for each row execute function public.handle_booking_cleaning_task();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  guest_id uuid references public.guests(id) on delete set null,
  channel public.channel_id not null default 'direct',
  external_ref text,
  rating numeric(3,1) check (rating between 0 and 10),
  rating_scale int not null default 5,     -- Airbnb 5, Booking 10
  title text,
  body text,
  category_ratings jsonb not null default '{}'::jsonb,
  reviewer_name text,
  response text,
  response_ai_draft text,
  responded_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reviews_org_idx on public.reviews(organization_id, submitted_at desc);
create unique index reviews_external_uniq on public.reviews(organization_id, channel, external_ref) where external_ref is not null;
create trigger reviews_updated_at before update on public.reviews for each row execute function public.set_updated_at();

create type public.expense_category as enum ('cleaning', 'maintenance', 'supplies', 'utilities', 'commission', 'tax', 'insurance', 'software', 'other');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  category public.expense_category not null default 'other',
  description text not null,
  amount numeric(12,2) not null,
  vat_amount numeric(12,2) not null default 0,
  currency text not null default 'NOK',
  incurred_on date not null default current_date,
  vendor text,
  receipt_url text,
  billable_to_owner boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_org_date_idx on public.expenses(organization_id, incurred_on);
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;
alter table public.reviews enable row level security;
alter table public.expenses enable row level security;

-- Oppgaver: alle medlemmer leser (vasker ser sine), personale skriver, tildelt person kan oppdatere status.
create policy "medlemmer leser" on public.tasks for select to authenticated using (
  public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[])
  or (assigned_to = (select auth.uid()) and public.is_org_member(organization_id))
);
create policy "personale oppretter" on public.tasks for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]));
create policy "personale eller tildelt endrer" on public.tasks for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[])
         or (assigned_to = (select auth.uid()) and public.is_org_member(organization_id)))
  with check (public.is_org_member(organization_id));
create policy "ledere sletter" on public.tasks for delete to authenticated using (public.can_manage(organization_id));

do $$
declare t text;
begin
  foreach t in array array['reviews','expenses'] loop
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere oppretter" on public.%I for insert to authenticated with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere endrer" on public.%I for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

-- Vaskere ser bookinger kun via oppgaver de er tildelt; de trenger ikke gjestedata.
-- (Bookings/guests-policyene i 0003 gir alle medlemmer lesetilgang; vi strammer inn for 'cleaner'.)
drop policy "medlemmer leser" on public.guests;
create policy "medlemmer leser" on public.guests for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]));
drop policy "medlemmer leser" on public.bookings;
create policy "medlemmer leser" on public.bookings for select to authenticated using (
  public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[])
  or exists (select 1 from public.tasks t where t.booking_id = bookings.id and t.assigned_to = (select auth.uid()))
);
