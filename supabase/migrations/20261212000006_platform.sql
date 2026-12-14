-- API-nøkler, webhooks, aktivitetslogg og AI-bruk. Northyhost er API-klart fra dag én.

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  prefix text not null,                   -- vises i UI, f.eks. "fj_live_ab12"
  key_hash text not null unique,          -- sha256 av hele nøkkelen; selve nøkkelen lagres aldri
  scopes text[] not null default array['read'],
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index api_keys_org_idx on public.api_keys(organization_id);

create table public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  url text not null check (url ~ '^https://'),
  description text,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  events text[] not null default array['booking.created','booking.updated','booking.cancelled'],
  enabled boolean not null default true,
  failure_count int not null default 0,
  last_delivery_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index webhook_endpoints_org_idx on public.webhook_endpoints(organization_id);
create trigger webhook_endpoints_updated_at before update on public.webhook_endpoints for each row execute function public.set_updated_at();

create table public.activity_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_type text not null default 'user',  -- user | ai | system | api | sync
  entity_type text not null,              -- booking, property, task, ...
  entity_id uuid,
  action text not null,                   -- created, updated, cancelled, ...
  summary text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index activity_log_org_idx on public.activity_log(organization_id, created_at desc);
create index activity_log_entity_idx on public.activity_log(entity_type, entity_id);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  task text not null,                     -- reply_draft, listing_copy, pricing, review_reply, ...
  model text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10,6),
  created_at timestamptz not null default now()
);
create index ai_usage_org_idx on public.ai_usage(organization_id, created_at desc);

-- Logg bookinghendelser automatisk.
create or replace function public.log_booking_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare act text;
begin
  if tg_op = 'INSERT' then act := 'created';
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then act := 'cancelled';
  elsif new.status is distinct from old.status then act := 'status_changed';
  elsif new.check_in <> old.check_in or new.check_out <> old.check_out then act := 'dates_changed';
  else return new;
  end if;
  insert into public.activity_log (organization_id, actor_id, actor_type, entity_type, entity_id, action, summary, data)
  values (new.organization_id, auth.uid(),
          case when auth.uid() is null then 'system' else 'user' end,
          'booking', new.id, act,
          new.confirmation_code || ' ' || to_char(new.check_in, 'DD.MM') || '–' || to_char(new.check_out, 'DD.MM.YYYY'),
          jsonb_build_object('status', new.status, 'channel', new.channel));
  return new;
end;
$$;
create trigger bookings_activity after insert or update on public.bookings
  for each row execute function public.log_booking_activity();

alter table public.api_keys enable row level security;
alter table public.webhook_endpoints enable row level security;
alter table public.activity_log enable row level security;
alter table public.ai_usage enable row level security;

do $$
declare t text;
begin
  foreach t in array array['api_keys','webhook_endpoints'] loop
    execute format('create policy "admin leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']::public.org_role[]))', t);
    execute format('create policy "admin oppretter" on public.%I for insert to authenticated with check (public.has_org_role(organization_id, array[''owner'',''admin'']::public.org_role[]))', t);
    execute format('create policy "admin endrer" on public.%I for update to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']::public.org_role[])) with check (public.has_org_role(organization_id, array[''owner'',''admin'']::public.org_role[]))', t);
    execute format('create policy "admin sletter" on public.%I for delete to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'']::public.org_role[]))', t);
  end loop;
end $$;

-- Logg og AI-bruk: les for ledere; skriving skjer fra server (service_role) eller triggere.
create policy "ledere leser" on public.activity_log for select to authenticated using (public.can_manage(organization_id));
create policy "ledere leser" on public.ai_usage for select to authenticated using (public.can_manage(organization_id));
create policy "medlem logger egen bruk" on public.ai_usage for insert to authenticated
  with check (public.is_org_member(organization_id) and user_id = (select auth.uid()));
