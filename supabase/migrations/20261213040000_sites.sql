-- Vertsnettsider: eget domene med eierskapsbevis, reserverte underdomener og bildelager.

-- ---------- Eget domene ----------
-- Én rad per organisasjon. Et domene er «pending» til TXT-posten _fjordly-verify.<domene>
-- inneholder tokenet. Flere organisasjoner kan ha samme domene som pending; bare én kan ha det verifisert.
create table if not exists public.site_domains (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  domain text not null check (domain = lower(domain) and char_length(domain) between 4 and 253),
  -- Uten «www.», brukes til unikhet og ruting.
  domain_key text generated always as (regexp_replace(lower(domain), '^www\.', '')) stored,
  token text not null check (char_length(token) >= 24),
  status text not null default 'pending' check (status in ('pending', 'verified')),
  points_here boolean not null default false,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  last_checked_at timestamptz
);

-- Første som verifiserer vinner: høyst ett verifisert krav per domene (uavhengig av store/små bokstaver og www).
create unique index if not exists site_domains_verified_key_idx on public.site_domains (domain_key) where status = 'verified';
create index if not exists site_domains_key_idx on public.site_domains (domain_key);

alter table public.site_domains enable row level security;

-- Ledere kan se domenet (og verifiseringstokenet) til egen organisasjon. Alle endringer går via serveren (service_role)
-- etter at rollen er sjekket (eier/admin), slik at ingen kan sette status = 'verified' selv.
drop policy if exists "medlemmer ser eget domene" on public.site_domains;
drop policy if exists "ledere ser eget domene" on public.site_domains;
create policy "ledere ser eget domene" on public.site_domains
  for select to authenticated using (public.can_manage(organization_id));

-- ---------- Reserverte underdomener ----------
create or replace function public.is_reserved_slug(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(candidate) = any (array[
    'www','app','api','admin','mail','email','smtp','imap','pop','ftp','ns','ns1','ns2','mx',
    'book','booking','betal','pay','sites','site','s','static','assets','cdn','img','images','media',
    'auth','login','logg-inn','signup','registrer','konto','account','dashboard','status','help','hjelp',
    'support','kundeservice','docs','blog','blogg','dev','test','staging','demo','preview','internal',
    'root','system','security','abuse','postmaster','webmaster','hostmaster','noreply','no-reply',
    'fjordly','northyhost','los','partner','partnere','eier','guide','verifiser','tillegg','renhold','webhooks'
  ]);
$$;

-- Gjelder nye og endrede rader. Eksisterende rader sjekkes ikke (not valid).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizations_slug_not_reserved') then
    alter table public.organizations
      add constraint organizations_slug_not_reserved check (not public.is_reserved_slug(slug)) not valid;
  end if;
end $$;

-- Samme funksjon som i core_tenancy, men hopper over reserverte navn når den velger slug.
create or replace function public.create_organization(org_name text, org_slug text default null)
returns public.organizations
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  base text;
  candidate text;
  n int := 0;
  org public.organizations;
begin
  if uid is null then
    raise exception 'Ikke innlogget' using errcode = '28000';
  end if;
  base := left(coalesce(nullif(public.slugify(coalesce(org_slug, org_name)), ''), 'org'), 50);
  if char_length(base) < 2 then base := base || '-org'; end if;
  candidate := base;
  while public.is_reserved_slug(candidate) or exists (select 1 from public.organizations where slug = candidate) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;

  insert into public.organizations (name, slug, created_by)
  values (trim(org_name), candidate, uid)
  returning * into org;

  insert into public.organization_members (organization_id, user_id, role)
  values (org.id, uid, 'owner');

  update public.profiles set default_organization_id = org.id
  where id = uid and default_organization_id is null;

  return org;
end;
$$;
revoke all on function public.create_organization(text, text) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;

-- ---------- Bilder til nettsiden (logo, toppbilde, «om oss») ----------
-- Offentlig bøtte. Filsti: <organization_id>/<fil>. Bare bilder, maks 2 MB (nettleseren skalerer ned først).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "medlemmer laster opp nettsidebilder" on storage.objects;
create policy "medlemmer laster opp nettsidebilder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-images' and public.can_manage(((storage.foldername(name))[1])::uuid));
drop policy if exists "medlemmer endrer nettsidebilder" on storage.objects;
create policy "medlemmer endrer nettsidebilder" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-images' and public.can_manage(((storage.foldername(name))[1])::uuid));
drop policy if exists "medlemmer sletter nettsidebilder" on storage.objects;
create policy "medlemmer sletter nettsidebilder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-images' and public.can_manage(((storage.foldername(name))[1])::uuid));
