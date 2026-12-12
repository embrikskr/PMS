-- Samlet innboks: ruting av innkommende e-post/SMS til organisasjon, og
-- duplikatvern for meldinger som kommer fra eksterne kilder.

create table public.inbox_routes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  property_id uuid references public.properties(id) on delete set null,
  medium public.message_medium not null check (medium in ('email', 'sms', 'whatsapp')),
  -- E-post: mottakeradresse (små bokstaver) eller token etter + i inbound-adressen.
  -- SMS: mottakernummer i E.164, f.eks. +4790000000.
  address text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (medium, address)
);
create index inbox_routes_org_idx on public.inbox_routes (organization_id);

alter table public.inbox_routes enable row level security;
create policy "medlemmer leser" on public.inbox_routes
  for select to authenticated using (public.is_org_member(organization_id));
create policy "ledere skriver" on public.inbox_routes
  for all to authenticated using (public.can_manage(organization_id))
  with check (public.can_manage(organization_id));

-- Samme eksterne melding skal bare lagres én gang (webhook + cron kan overlappe).
create unique index messages_external_uniq
  on public.messages (organization_id, external_message_id)
  where external_message_id is not null;
