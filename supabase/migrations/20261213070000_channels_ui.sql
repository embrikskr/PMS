-- Kanalsiden: feilteller og varsling på koblinger, varslingstidspunkt på konflikter,
-- flere «andre» kalendere per enhet og én eksportadresse per enhet.
-- Avhenger av 20261212100000_channels.sql.

alter table public.channel_connections
  add column if not exists last_attempt_at timestamptz,
  add column if not exists consecutive_failures int not null default 0,
  add column if not exists failure_notified_at timestamptz;

alter table public.booking_conflicts
  add column if not exists notified_at timestamptz;

-- Én kalender per kanal per enhet, men flere av typen «annet» (FINN, Novasol, Google-kalender …).
alter table public.channel_connections
  drop constraint if exists channel_connections_unit_id_provider_channel_key;
create unique index if not exists channel_connections_unit_channel_uniq
  on public.channel_connections (unit_id, provider, channel) where channel <> 'other';
create unique index if not exists channel_connections_unit_url_uniq
  on public.channel_connections (unit_id, ical_import_url) where ical_import_url is not null;

create index if not exists channel_sync_runs_org_idx
  on public.channel_sync_runs (organization_id, started_at desc);

-- Enhetens egen eksportadresse (uten kobling): bare én aktiv om gangen.
create unique index if not exists ical_export_tokens_unit_active_uniq
  on public.ical_export_tokens (unit_id) where connection_id is null and revoked_at is null;
