-- Admin: følge opp henvendelser fra nettsiden (status og eget notat).
alter table public.leads add column if not exists note text check (char_length(note) <= 5000);
alter table public.leads add column if not exists updated_at timestamptz;
alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'contacted', 'won', 'lost', 'handled', 'spam'));
create index if not exists leads_status_idx on public.leads(status, created_at desc);
