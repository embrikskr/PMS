-- Kunden velger selv hva AI får gjøre: nivå per tema for gjestemeldinger og egne nivåer for renhold.
-- Eksisterende rader beholder dagens oppførsel (tomt topics = de fem enkle temaene på Halvautomatisk).

alter table public.autopilot_settings add column if not exists topics jsonb not null default '{}'::jsonb;
alter table public.autopilot_settings add column if not exists cleaning jsonb not null default '{}'::jsonb;

-- Siste gjestemelding AI lot være å svare på fordi temaet er av (så den ikke vurderes på nytt hver kjøring).
alter table public.conversations add column if not exists ai_skipped_message_id uuid;
-- Temaet AI-svaret gjelder. Sjekkes på nytt rett før sending.
alter table public.messages add column if not exists ai_topic text;

-- Meldinger mellom vaskere, AI og utleier: spørsmål, påminnelser og varsler om forsinkelse.
create table if not exists public.cleaning_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  property_id uuid references public.properties(id) on delete cascade,
  cleaner_id uuid references public.cleaners(id) on delete set null,
  cleaner_name text not null default '',
  kind text not null check (kind in ('question', 'reminder', 'delay')),
  status text not null check (status in ('waiting', 'suggested', 'answered', 'sent', 'dismissed')),
  language text not null default 'nb',
  body text not null default '',              -- spørsmålet eller påminnelsen, på vaskerens språk
  body_host text,                             -- det samme på utleierens språk
  suggestion text,                            -- AI-ens forslag til svar, på vaskerens språk
  suggestion_host text,
  reply text,                                 -- svaret vaskeren har fått
  reply_by text check (reply_by in ('ai', 'host')),
  note text,                                  -- f.eks. 'no_email'
  dedupe_key text,                            -- én påminnelse og ett varsel per oppgave per dag
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create unique index if not exists cleaning_messages_dedupe_uniq on public.cleaning_messages(organization_id, dedupe_key);
create index if not exists cleaning_messages_org_idx on public.cleaning_messages(organization_id, created_at desc);
create index if not exists cleaning_messages_task_idx on public.cleaning_messages(task_id);

-- Bare ledere leser. Alt skrives av serveren (service_role) etter at tilgangen er sjekket.
alter table public.cleaning_messages enable row level security;
drop policy if exists "ledere leser" on public.cleaning_messages;
create policy "ledere leser" on public.cleaning_messages for select to authenticated using (public.can_manage(organization_id));
