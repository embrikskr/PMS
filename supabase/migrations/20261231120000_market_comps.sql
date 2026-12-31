-- Samletall for sammenlignbare boliger per gruppe (destinasjon, boligtype, soverom) fra AirROI.
-- Felles for alle kunder, ingen kundedata og ingen enkeltannonser. Leses og skrives bare av serveren.
-- Vilkårene til AirROI tillater lagring i maks 30 dager: koden henter på nytt etter 25 og bruker aldri eldre tall,
-- og den daglige prisjobben sletter rader som er eldre enn 30 dager.

create table if not exists public.market_comps (
  group_key text primary key,
  data jsonb,
  failed boolean not null default false,
  fetched_at timestamptz not null default now()
);

-- RLS på uten policyer: bare service role kommer til.
alter table public.market_comps enable row level security;
revoke all on public.market_comps from anon, authenticated;
