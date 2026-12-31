-- Funn fra AI-ens nettsøk per sted: arrangementer og priser i nærheten, med lenke til kilden.
-- Felles for alle kunder, ingen kundedata. Leses og skrives bare av serveren.
-- items inneholder bare det som er kontrollert mot kilden (se src/lib/pricing/market/research.ts).

create table if not exists public.area_research (
  area_key text not null,
  kind text not null check (kind in ('events', 'prices')),
  items jsonb not null default '[]'::jsonb,
  searched_at timestamptz not null,
  tried_at timestamptz not null default now(),
  cost_usd numeric(10,4),
  primary key (area_key, kind)
);

-- RLS på uten policyer: bare service role kommer til.
alter table public.area_research enable row level security;
revoke all on public.area_research from anon, authenticated;
