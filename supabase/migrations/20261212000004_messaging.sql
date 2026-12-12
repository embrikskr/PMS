-- Innboks: samtaler, meldinger (inkl. AI-utkast) og maler/automatiske meldinger.

create type public.message_direction as enum ('inbound', 'outbound');
create type public.message_sender as enum ('guest', 'user', 'ai', 'system');
create type public.message_status as enum ('draft', 'scheduled', 'queued', 'sent', 'delivered', 'read', 'failed');
create type public.message_medium as enum ('channel', 'email', 'sms', 'whatsapp', 'internal');
create type public.conversation_status as enum ('open', 'pending', 'closed');
create type public.template_trigger as enum (
  'manual', 'booking_confirmed', 'before_check_in', 'check_in', 'during_stay',
  'before_check_out', 'check_out', 'after_check_out', 'booking_cancelled', 'inquiry'
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  guest_id uuid references public.guests(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  channel public.channel_id not null default 'direct',
  external_thread_id text,
  subject text,
  status public.conversation_status not null default 'open',
  assigned_to uuid references auth.users(id) on delete set null,
  ai_autopilot boolean not null default false,    -- la AI svare automatisk i denne tråden
  unread_count int not null default 0,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_org_last_idx on public.conversations(organization_id, last_message_at desc);
create index conversations_booking_idx on public.conversations(booking_id);
create unique index conversations_external_uniq on public.conversations(organization_id, channel, external_thread_id) where external_thread_id is not null;
create trigger conversations_updated_at before update on public.conversations for each row execute function public.set_updated_at();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  direction public.message_direction not null,
  sender_type public.message_sender not null,
  sender_user_id uuid references auth.users(id) on delete set null,
  medium public.message_medium not null default 'channel',
  status public.message_status not null default 'sent',
  body text not null,
  language text,
  translated_body text,
  attachments jsonb not null default '[]'::jsonb,
  ai_generated boolean not null default false,
  ai_confidence numeric(4,3),
  template_id uuid,
  external_message_id text,
  scheduled_for timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages(conversation_id, created_at);
create index messages_org_idx on public.messages(organization_id);
create index messages_scheduled_idx on public.messages(scheduled_for) where status = 'scheduled';

create table public.message_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger public.template_trigger not null default 'manual',
  offset_minutes int not null default 0,        -- relativt til triggeren (negativ = før)
  send_time time,                               -- valgfritt fast klokkeslett
  channels public.channel_id[],                 -- null = alle
  property_ids uuid[],                          -- null = alle
  language text not null default 'nb',
  subject text,
  body text not null,                           -- støtter {{guest.first_name}}, {{property.wifi_password}} osv.
  use_ai_personalization boolean not null default false,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index message_templates_org_idx on public.message_templates(organization_id);
create trigger message_templates_updated_at before update on public.message_templates for each row execute function public.set_updated_at();

alter table public.messages add constraint messages_template_fk
  foreign key (template_id) references public.message_templates(id) on delete set null;

-- Oppdater samtalens siste melding / uleste.
create or replace function public.handle_new_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.organization_id is distinct from (select organization_id from public.conversations where id = new.conversation_id) then
    raise exception 'conversation_id tilhører en annen organisasjon';
  end if;
  if new.status in ('sent', 'delivered', 'read') or new.direction = 'inbound' then
    update public.conversations
       set last_message_at = coalesce(new.sent_at, new.created_at),
           last_message_preview = left(new.body, 160),
           unread_count = case when new.direction = 'inbound' then unread_count + 1 else unread_count end,
           status = case when new.direction = 'inbound' then 'open'::public.conversation_status else status end
     where id = new.conversation_id;
  end if;
  return new;
end;
$$;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.handle_new_message();

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_templates enable row level security;

do $$
declare t text;
begin
  foreach t in array array['conversations','messages'] loop
    execute format('create policy "medlemmer leser" on public.%I for select to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "personale oppretter" on public.%I for insert to authenticated with check (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "personale endrer" on public.%I for update to authenticated using (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[])) with check (public.has_org_role(organization_id, array[''owner'',''admin'',''manager'',''staff'']::public.org_role[]))', t);
    execute format('create policy "ledere sletter" on public.%I for delete to authenticated using (public.can_manage(organization_id))', t);
  end loop;
end $$;

create policy "medlemmer leser" on public.message_templates for select to authenticated using (public.is_org_member(organization_id));
create policy "ledere oppretter" on public.message_templates for insert to authenticated with check (public.can_manage(organization_id));
create policy "ledere endrer" on public.message_templates for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
create policy "ledere sletter" on public.message_templates for delete to authenticated using (public.can_manage(organization_id));
