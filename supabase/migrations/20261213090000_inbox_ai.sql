-- Innboks og AI: hurtigsvar per organisasjon, morgenbrief per dag, samtale-sammendrag.
-- (ai_usage og messages.translated_body finnes fra før.)

-- ---------- Hurtigsvar ----------
create table if not exists public.quick_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 4000),   -- støtter {{gjest.fornavn}}, {{dørkode}} osv.
  language text,                                                     -- valgfritt, f.eks. 'nb' eller 'en'
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists quick_replies_org_idx on public.quick_replies(organization_id, position);
drop trigger if exists quick_replies_updated_at on public.quick_replies;
create trigger quick_replies_updated_at before update on public.quick_replies for each row execute function public.set_updated_at();

alter table public.quick_replies enable row level security;
drop policy if exists "medlemmer leser" on public.quick_replies;
drop policy if exists "personale leser" on public.quick_replies;
drop policy if exists "ledere oppretter" on public.quick_replies;
drop policy if exists "ledere endrer" on public.quick_replies;
drop policy if exists "ledere sletter" on public.quick_replies;
create policy "personale leser" on public.quick_replies for select to authenticated using (public.is_staff(organization_id));
create policy "ledere oppretter" on public.quick_replies for insert to authenticated with check (public.can_manage(organization_id));
create policy "ledere endrer" on public.quick_replies for update to authenticated using (public.can_manage(organization_id)) with check (public.can_manage(organization_id));
create policy "ledere sletter" on public.quick_replies for delete to authenticated using (public.can_manage(organization_id));

-- Standardsett for nye organisasjoner (uten koder). Samme tekster som DEFAULT_QUICK_REPLIES i src/lib/inbox/quick-replies.ts.
create or replace function public.seed_quick_replies(org uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.quick_replies (organization_id, title, body, language, position)
  select org, v.title, v.body, 'nb', v.position
  from (values
    (0, 'Innsjekk og dørkode', E'Hei {{gjest.fornavn}}!\n\nInnsjekk er {{innsjekk}} fra kl. {{innsjekktid}}. Adressen er {{adresse}}.\nDørkoden er {{dørkode}}.\n\nVelkommen!'),
    (1, 'Wifi', 'Hei {{gjest.fornavn}}! Wifi: {{wifi}}'),
    (2, 'Gjesteguide', 'Hei {{gjest.fornavn}}! Veibeskrivelse, parkering og husregler finner du i gjesteguiden: {{guide_lenke}}'),
    (3, 'Utsjekk', 'Hei {{gjest.fornavn}}! En liten påminnelse: utsjekk er {{utsjekk}} innen kl. {{utsjekktid}}. God tur videre!'),
    (4, 'Takk for oppholdet', 'Tusen takk for besøket, {{gjest.fornavn}}! Vi håper dere hadde det fint i {{eiendom.navn}}. Velkommen tilbake.')
  ) as v(position, title, body)
  where not exists (select 1 from public.quick_replies q where q.organization_id = org);
$$;
revoke all on function public.seed_quick_replies(uuid) from public, anon, authenticated;

create or replace function public.handle_new_org_quick_replies()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_quick_replies(new.id);
  return new;
end;
$$;
drop trigger if exists organizations_seed_quick_replies on public.organizations;
create trigger organizations_seed_quick_replies after insert on public.organizations
  for each row execute function public.handle_new_org_quick_replies();

-- Eksisterende organisasjoner får standardsettet én gang.
select public.seed_quick_replies(o.id) from public.organizations o;

-- ---------- Morgenbrief: én per organisasjon per dag ----------
create table if not exists public.ai_briefs (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  day date not null,
  body text not null,
  generated_at timestamptz not null default now(),
  primary key (organization_id, day)
);
alter table public.ai_briefs enable row level security;
drop policy if exists "medlemmer leser" on public.ai_briefs;
drop policy if exists "medlemmer oppretter" on public.ai_briefs;
drop policy if exists "medlemmer endrer" on public.ai_briefs;
drop policy if exists "personale leser" on public.ai_briefs;
drop policy if exists "personale oppretter" on public.ai_briefs;
drop policy if exists "personale endrer" on public.ai_briefs;
-- Briefen nevner gjester og bookinger: bare personale, ikke vaskere.
create policy "personale leser" on public.ai_briefs for select to authenticated using (public.is_staff(organization_id));
create policy "personale oppretter" on public.ai_briefs for insert to authenticated with check (public.is_staff(organization_id));
create policy "personale endrer" on public.ai_briefs for update to authenticated using (public.is_staff(organization_id)) with check (public.is_staff(organization_id));

-- ---------- Samtale-sammendrag (lages på nytt når det kommer nye meldinger) ----------
create table if not exists public.conversation_summaries (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  summary text not null,
  highlights jsonb not null default '[]'::jsonb,
  open_questions jsonb not null default '[]'::jsonb,
  message_count int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists conversation_summaries_org_idx on public.conversation_summaries(organization_id);
alter table public.conversation_summaries enable row level security;
drop policy if exists "personale leser" on public.conversation_summaries;
drop policy if exists "personale oppretter" on public.conversation_summaries;
drop policy if exists "personale endrer" on public.conversation_summaries;
create policy "personale leser" on public.conversation_summaries for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]));
create policy "personale oppretter" on public.conversation_summaries for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]));
create policy "personale endrer" on public.conversation_summaries for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin','manager','staff']::public.org_role[]));
