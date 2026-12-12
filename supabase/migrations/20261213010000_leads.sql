-- Henvendelser fra den offentlige nettsiden (kontakt, demo, tilbud, partner).
-- Skrives og leses kun av serveren (service_role). RLS er på uten policyer, så ingen andre slipper til.
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('kontakt', 'demo', 'tilbud', 'partner')),
  name text not null check (char_length(name) <= 200),
  email text not null check (char_length(email) <= 320),
  phone text check (char_length(phone) <= 40),
  company text check (char_length(company) <= 200),
  units int check (units is null or (units > 0 and units <= 10000)),
  topic text check (char_length(topic) <= 200),
  message text check (char_length(message) <= 5000),
  -- Øvrige skjemafelt (land, dagens system, ønsket pakke, partnertype).
  meta jsonb not null default '{}'::jsonb,
  locale text,
  status text not null default 'new' check (status in ('new', 'handled', 'spam')),
  created_at timestamptz not null default now()
);
create index if not exists leads_created_idx on public.leads(created_at desc);
create index if not exists leads_kind_status_idx on public.leads(kind, status, created_at desc);

alter table public.leads enable row level security;
