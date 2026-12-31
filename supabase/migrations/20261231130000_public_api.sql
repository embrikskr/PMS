-- Åpent API for kunder (/api/v1): nøkler med kvote, egne ID-er fra kundens system, hendelser og webhooks.
-- Bygger på api_keys og webhook_endpoints fra 20261212000006_platform.sql. Trygg å kjøre flere ganger.
--
-- Hendelser lages av triggere, så kunden får beskjed uansett hvem som gjorde endringen
-- (dashbordet, kanalsynk, direktebooking, automasjoner eller API-et selv).

-- ---------- Kundens egen ID på radene ----------
alter table public.properties add column if not exists external_id text;
alter table public.guests     add column if not exists external_id text;
alter table public.bookings   add column if not exists external_id text;
alter table public.tasks      add column if not exists external_id text;
comment on column public.bookings.external_id is 'ID i kundens eget system (settes via API). external_ref er kanalens ID.';

create unique index if not exists properties_external_id_uniq on public.properties(organization_id, external_id) where external_id is not null;
create unique index if not exists guests_external_id_uniq     on public.guests(organization_id, external_id)     where external_id is not null;
create unique index if not exists bookings_external_id_uniq   on public.bookings(organization_id, external_id)   where external_id is not null;
create unique index if not exists tasks_external_id_uniq      on public.tasks(organization_id, external_id)      where external_id is not null;

-- Lister i API-et sorteres på (updated_at, id), så kunden kan hente bare det som er endret.
create index if not exists properties_api_idx on public.properties(organization_id, updated_at, id);
create index if not exists guests_api_idx     on public.guests(organization_id, updated_at, id);
create index if not exists bookings_api_idx   on public.bookings(organization_id, updated_at, id);
create index if not exists tasks_api_idx      on public.tasks(organization_id, updated_at, id);

-- ---------- Nøkler: kvote per minutt ----------
alter table public.api_keys add column if not exists rate_limit int not null default 300 check (rate_limit between 1 and 10000);
alter table public.api_keys add column if not exists rate_window timestamptz;
alter table public.api_keys add column if not exists rate_count int not null default 0;

-- Slår opp nøkkelen og teller kallet i én atomisk operasjon. Ukjent, utløpt eller tilbakekalt nøkkel gir null.
create or replace function public.api_authenticate(p_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.api_keys;
  w timestamptz := pg_catalog.date_trunc('minute', pg_catalog.now());
begin
  update public.api_keys
     set rate_count = case when rate_window = w then rate_count + 1 else 1 end,
         rate_window = w,
         last_used_at = pg_catalog.now()
   where key_hash = p_hash
     and revoked_at is null
     and (expires_at is null or expires_at > pg_catalog.now())
  returning * into k;
  if k.id is null then return null; end if;
  return pg_catalog.jsonb_build_object(
    'key_id', k.id, 'organization_id', k.organization_id, 'name', k.name, 'scopes', pg_catalog.to_jsonb(k.scopes),
    'limit', k.rate_limit, 'remaining', greatest(k.rate_limit - k.rate_count, 0),
    'allowed', k.rate_count <= k.rate_limit,
    'reset', pg_catalog.ceil(extract(epoch from (w + interval '1 minute' - pg_catalog.now())))::int
  );
end;
$$;

-- ---------- Idempotens: samme Idempotency-Key gir samme svar, ikke to bookinger ----------
create table if not exists public.api_idempotency (
  api_key_id uuid not null references public.api_keys(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 200),
  request_hash text not null,
  status int,                             -- null = kallet pågår fortsatt
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (api_key_id, key)
);
create index if not exists api_idempotency_created_idx on public.api_idempotency(created_at);
alter table public.api_idempotency enable row level security;   -- ingen policyer: bare serveren

-- ---------- Hendelser og leveringer ----------
create table if not exists public.api_events (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  type text not null,                     -- booking.created, task.completed, calendar.updated ...
  entity_type text not null,              -- booking | property | guest | task | calendar
  entity_id uuid not null,                -- for calendar: eiendommen
  data jsonb not null default '{}'::jsonb, -- bare det som ikke kan leses senere (f.eks. datoene i kalenderen). Aldri persondata.
  created_at timestamptz not null default now()
);
create index if not exists api_events_org_seq_idx on public.api_events(organization_id, seq);
create index if not exists api_events_created_idx on public.api_events(created_at);

create table if not exists public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  event_id uuid not null references public.api_events(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  response_status int,
  error text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (endpoint_id, event_id)
);
create index if not exists webhook_deliveries_due_idx on public.webhook_deliveries(endpoint_id, next_attempt_at) where status = 'pending';
create index if not exists webhook_deliveries_org_idx on public.webhook_deliveries(organization_id, created_at desc);
create index if not exists webhook_deliveries_event_idx on public.webhook_deliveries(event_id);

alter table public.webhook_endpoints add column if not exists disabled_at timestamptz;  -- satt når vi slo den av etter gjentatte feil

alter table public.api_events enable row level security;
alter table public.webhook_deliveries enable row level security;
drop policy if exists "admin leser" on public.api_events;
create policy "admin leser" on public.api_events for select to authenticated using (public.is_org_admin(organization_id));
drop policy if exists "admin leser" on public.webhook_deliveries;
create policy "admin leser" on public.webhook_deliveries for select to authenticated using (public.is_org_admin(organization_id));

-- Lagrer én hendelse og legger den i kø til webhookene som vil ha den.
-- Organisasjoner uten API-nøkkel eller webhook får ingen rader i det hele tatt.
create or replace function public.emit_api_event(p_org uuid, p_type text, p_entity_type text, p_entity uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare ev uuid;
begin
  if p_org is null or p_entity is null then return; end if;
  -- Slettes hele organisasjonen, er raden alt borte: ikke lag hendelser som peker på den.
  if not exists (select 1 from public.organizations where id = p_org) then return; end if;
  if not exists (select 1 from public.webhook_endpoints where organization_id = p_org and enabled)
     and not exists (select 1 from public.api_keys where organization_id = p_org and revoked_at is null) then
    return;
  end if;
  insert into public.api_events (organization_id, type, entity_type, entity_id, data)
  values (p_org, p_type, p_entity_type, p_entity, coalesce(p_data, '{}'::jsonb))
  returning id into ev;
  insert into public.webhook_deliveries (organization_id, endpoint_id, event_id)
  select p_org, w.id, ev from public.webhook_endpoints w
   where w.organization_id = p_org and w.enabled and (p_type = any (w.events) or '*' = any (w.events));
end;
$$;

-- Felles radtrigger. Feiler hendelsen, skal bookingen likevel lagres.
create or replace function public.api_row_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kind text := tg_argv[0];
  -- Felt som ikke vises i API-et, eller som endrer seg uten at det betyr noe for kunden.
  noise constant text[] := array['updated_at','raw','external_id','guidebook','wifi_name','wifi_password','access_instructions','photos','completed_by'];
  before jsonb;
  after jsonb;
  act text;
begin
  begin
    if tg_op = 'DELETE' then
      perform public.emit_api_event(old.organization_id, kind || '.deleted', kind, old.id, '{}'::jsonb);
      return null;
    end if;
    after := pg_catalog.to_jsonb(new) - noise;
    if tg_op = 'INSERT' then
      act := 'created';
    else
      before := pg_catalog.to_jsonb(old) - noise;
      if before = after then return null; end if;
      act := 'updated';
      if kind = 'booking' and after ->> 'status' = 'cancelled' and before ->> 'status' <> 'cancelled' then act := 'cancelled'; end if;
      if kind = 'task' and after ->> 'status' = 'done' and before ->> 'status' <> 'done' then act := 'completed'; end if;
    end if;
    perform public.emit_api_event(new.organization_id, kind || '.' || act, kind, new.id, '{}'::jsonb);
  exception when others then
    raise warning 'api_row_event %: %', kind, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists zz_api_event on public.bookings;
create trigger zz_api_event after insert or update or delete on public.bookings for each row execute function public.api_row_event('booking');
drop trigger if exists zz_api_event on public.properties;
create trigger zz_api_event after insert or update or delete on public.properties for each row execute function public.api_row_event('property');
drop trigger if exists zz_api_event on public.guests;
create trigger zz_api_event after insert or update or delete on public.guests for each row execute function public.api_row_event('guest');
drop trigger if exists zz_api_event on public.tasks;
create trigger zz_api_event after insert or update or delete on public.tasks for each row execute function public.api_row_event('task');

-- Kalender: én hendelse per enhet per lagring (ikke én per natt).
create or replace function public.api_calendar_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare r record;
begin
  begin
    if tg_op = 'UPDATE' then
      for r in
        select n.organization_id, u.property_id, min(n.date) as d1, max(n.date) as d2
          from new_rows n
          join old_rows o on o.unit_id = n.unit_id and o.date = n.date
          join public.units u on u.id = n.unit_id
         where (n.price, n.min_stay, n.closed) is distinct from (o.price, o.min_stay, o.closed)
         group by 1, 2
      loop
        perform public.emit_api_event(r.organization_id, 'calendar.updated', 'calendar', r.property_id, pg_catalog.jsonb_build_object('from', r.d1, 'to', r.d2));
      end loop;
    else
      for r in
        select c.organization_id, u.property_id, min(c.date) as d1, max(c.date) as d2
          from changed_rows c join public.units u on u.id = c.unit_id
         group by 1, 2
      loop
        perform public.emit_api_event(r.organization_id, 'calendar.updated', 'calendar', r.property_id, pg_catalog.jsonb_build_object('from', r.d1, 'to', r.d2));
      end loop;
    end if;
  exception when others then
    raise warning 'api_calendar_event: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists zz_api_calendar_ins on public.unit_calendar;
create trigger zz_api_calendar_ins after insert on public.unit_calendar
  referencing new table as changed_rows for each statement execute function public.api_calendar_event();
drop trigger if exists zz_api_calendar_upd on public.unit_calendar;
create trigger zz_api_calendar_upd after update on public.unit_calendar
  referencing old table as old_rows new table as new_rows for each statement execute function public.api_calendar_event();
drop trigger if exists zz_api_calendar_del on public.unit_calendar;
create trigger zz_api_calendar_del after delete on public.unit_calendar
  referencing old table as changed_rows for each statement execute function public.api_calendar_event();

-- ---------- Utsending ----------
-- Henter leveringer som er klare, maks 25 per webhook så én treg mottaker ikke stopper de andre.
-- Raden «leies» i to minutter: krasjer serveren, prøves den igjen.
create or replace function public.claim_webhook_deliveries(p_limit int default 100)
returns table (delivery_id uuid, attempt int, organization_id uuid, url text, secret text,
               event_id uuid, event_type text, entity_type text, entity_id uuid, event_data jsonb, event_created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with due as (
    select d.id
      from public.webhook_endpoints w
      cross join lateral (
        select x.id, x.next_attempt_at from public.webhook_deliveries x
         where x.endpoint_id = w.id and x.status = 'pending' and x.next_attempt_at <= pg_catalog.now()
         order by x.next_attempt_at
         limit 25
         for update skip locked
      ) d
     where w.enabled
     limit greatest(1, least(p_limit, 500))
  ), claimed as (
    update public.webhook_deliveries d
       set attempts = d.attempts + 1, next_attempt_at = pg_catalog.now() + interval '2 minutes'
      from due where d.id = due.id
    returning d.id, d.attempts, d.organization_id, d.endpoint_id, d.event_id
  )
  select c.id, c.attempts, c.organization_id, w.url, w.secret, e.id, e.type, e.entity_type, e.entity_id, e.data, e.created_at
    from claimed c
    join public.webhook_endpoints w on w.id = c.endpoint_id
    join public.api_events e on e.id = c.event_id
   order by e.seq;
end;
$$;

-- Lagrer resultatet. Etter 8 forsøk (ca. to døgn) gir vi opp, og slår av webhooken hvis ingenting har virket.
create or replace function public.finish_webhook_delivery(p_delivery uuid, p_ok boolean, p_status int, p_error text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.webhook_deliveries;
  waits constant interval[] := array['1 minute','5 minutes','30 minutes','2 hours','6 hours','12 hours','24 hours']::interval[];
  gave_up boolean;
begin
  select * into d from public.webhook_deliveries where id = p_delivery for update;
  if d.id is null or d.status <> 'pending' then return; end if;
  if p_ok then
    update public.webhook_deliveries set status = 'delivered', delivered_at = pg_catalog.now(), response_status = p_status, error = null where id = d.id;
    update public.webhook_endpoints set failure_count = 0, last_delivery_at = pg_catalog.now() where id = d.endpoint_id;
    return;
  end if;
  gave_up := d.attempts > pg_catalog.array_length(waits, 1);
  update public.webhook_deliveries
     set status = case when gave_up then 'failed' else 'pending' end,
         next_attempt_at = pg_catalog.now() + coalesce(waits[d.attempts], interval '0'),
         response_status = p_status, error = pg_catalog.left(p_error, 300)
   where id = d.id;
  update public.webhook_endpoints
     set failure_count = failure_count + 1,
         enabled = case when gave_up and failure_count + 1 >= 8 then false else enabled end,
         disabled_at = case when gave_up and failure_count + 1 >= 8 then pg_catalog.now() else disabled_at end
   where id = d.endpoint_id;
end;
$$;

create or replace function public.api_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.api_idempotency where created_at < pg_catalog.now() - interval '24 hours';
  delete from public.api_events where created_at < pg_catalog.now() - interval '30 days';
$$;

-- Bare serveren (service_role) får kalle disse.
revoke all on function public.api_authenticate(text) from public, anon, authenticated;
revoke all on function public.emit_api_event(uuid, text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.api_row_event() from public, anon, authenticated;
revoke all on function public.api_calendar_event() from public, anon, authenticated;
revoke all on function public.claim_webhook_deliveries(int) from public, anon, authenticated;
revoke all on function public.finish_webhook_delivery(uuid, boolean, int, text) from public, anon, authenticated;
revoke all on function public.api_cleanup() from public, anon, authenticated;
grant execute on function public.api_authenticate(text) to service_role;
grant execute on function public.claim_webhook_deliveries(int) to service_role;
grant execute on function public.finish_webhook_delivery(uuid, boolean, int, text) to service_role;
grant execute on function public.api_cleanup() to service_role;
