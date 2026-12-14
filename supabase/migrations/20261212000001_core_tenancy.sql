-- Northyhost: kjerne for flerleietaker (organisasjoner, brukere, roller) og felles hjelpere.
-- Alle forretningstabeller har organization_id og beskyttes med RLS via is_org_member/has_org_role.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;
create extension if not exists btree_gist with schema extensions;

-- ---------- Enums ----------
create type public.org_role as enum ('owner', 'admin', 'manager', 'staff', 'cleaner');
create type public.subscription_plan as enum ('trial', 'starter', 'pro', 'business');

-- ---------- Felles triggerfunksjon ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Organisasjoner (leietakere) ----------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  org_number text,                         -- norsk organisasjonsnummer
  vat_registered boolean not null default false,
  country text not null default 'NO' check (char_length(country) = 2),
  currency text not null default 'NOK' check (char_length(currency) = 3),
  timezone text not null default 'Europe/Oslo',
  locale text not null default 'nb',
  email text,
  phone text,
  address_line1 text,
  postal_code text,
  city text,
  logo_url text,
  plan public.subscription_plan not null default 'trial',
  trial_ends_at timestamptz default (now() + interval '14 days'),
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();

-- ---------- Profiler (1:1 med auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  phone text,
  locale text not null default 'nb',
  default_organization_id uuid references public.organizations(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Medlemskap ----------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id);
create trigger organization_members_updated_at before update on public.organization_members
  for each row execute function public.set_updated_at();

-- ---------- Invitasjoner ----------
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email extensions.citext not null,
  role public.org_role not null default 'staff' check (role <> 'owner'),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index organization_invitations_org_idx on public.organization_invitations(organization_id);
create index organization_invitations_email_idx on public.organization_invitations(email);

-- ---------- RLS-hjelpere ----------
-- security definer slik at de kan lese organization_members uten å trigge RLS-rekursjon.
create or replace function public.is_org_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_org_role(org uuid, roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org
      and m.user_id = (select auth.uid())
      and m.role = any(roles)
  );
$$;

-- Kortform for de som kan endre driftsdata.
create or replace function public.can_manage(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_org_role(org, array['owner','admin','manager']::public.org_role[]);
$$;

create or replace function public.user_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organization_id from public.organization_members where user_id = (select auth.uid());
$$;

revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, public.org_role[]) from public, anon;
revoke all on function public.can_manage(uuid) from public, anon;
revoke all on function public.user_org_ids() from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated, service_role;
grant execute on function public.has_org_role(uuid, public.org_role[]) to authenticated, service_role;
grant execute on function public.can_manage(uuid) to authenticated, service_role;
grant execute on function public.user_org_ids() to authenticated, service_role;

-- ---------- RLS ----------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invitations enable row level security;

create policy "medlemmer ser org" on public.organizations
  for select to authenticated using (public.is_org_member(id));
create policy "eier/admin endrer org" on public.organizations
  for update to authenticated
  using (public.has_org_role(id, array['owner','admin']::public.org_role[]))
  with check (public.has_org_role(id, array['owner','admin']::public.org_role[]));
create policy "eier sletter org" on public.organizations
  for delete to authenticated using (public.has_org_role(id, array['owner']::public.org_role[]));
-- Opprettelse skjer via public.create_organization().

create policy "egen profil" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.organization_members m
      where m.user_id = profiles.id and m.organization_id in (select public.user_org_ids())
    )
  );
create policy "oppdater egen profil" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "medlemmer ser medlemmer" on public.organization_members
  for select to authenticated using (public.is_org_member(organization_id));
create policy "admin legger til medlemmer" on public.organization_members
  for insert to authenticated
  with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]) and role <> 'owner');
create policy "admin endrer medlemmer" on public.organization_members
  for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[])
              and (role <> 'owner' or public.has_org_role(organization_id, array['owner']::public.org_role[])));
create policy "admin fjerner medlemmer, alle kan forlate" on public.organization_members
  for delete to authenticated using (
    user_id = (select auth.uid())
    or (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]) and role <> 'owner')
  );

create policy "admin ser invitasjoner" on public.organization_invitations
  for select to authenticated using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));
create policy "admin lager invitasjoner" on public.organization_invitations
  for insert to authenticated with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));
create policy "admin sletter invitasjoner" on public.organization_invitations
  for delete to authenticated using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));

-- ---------- Opprett organisasjon (gjør innlogget bruker til eier) ----------
create or replace function public.slugify(input text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(
    lower(translate(coalesce(input, ''), 'æøåÆØÅäöüÄÖÜéèÉÈ', 'aoaaoaaouaouueeee')),
    '[^a-z0-9]+', '-', 'g'));
$$;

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
  while exists (select 1 from public.organizations where slug = candidate) loop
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

-- ---------- Godta invitasjon ----------
create or replace function public.accept_invitation(invite_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  inv public.organization_invitations;
begin
  if uid is null then raise exception 'Ikke innlogget' using errcode = '28000'; end if;
  select email into user_email from auth.users where id = uid;
  select * into inv from public.organization_invitations
   where token = invite_token and accepted_at is null and expires_at > now();
  if inv.id is null then raise exception 'Invitasjonen er ugyldig eller utløpt'; end if;
  if lower(inv.email::text) <> lower(user_email) then
    raise exception 'Invitasjonen gjelder en annen e-postadresse';
  end if;
  insert into public.organization_members (organization_id, user_id, role)
  values (inv.organization_id, uid, inv.role)
  on conflict (organization_id, user_id) do nothing;
  update public.organization_invitations set accepted_at = now() where id = inv.id;
  update public.profiles set default_organization_id = inv.organization_id
   where id = uid and default_organization_id is null;
  return inv.organization_id;
end;
$$;
revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;

-- ---------- Ny bruker: lag profil, og organisasjon hvis firmanavn er oppgitt ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  company text := nullif(trim(new.raw_user_meta_data ->> 'company_name'), '');
  base text;
  candidate text;
  n int := 0;
  new_org uuid;
begin
  insert into public.profiles (id, email, full_name, avatar_url, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;

  -- Ventende invitasjoner til samme e-post blir medlemskap automatisk.
  insert into public.organization_members (organization_id, user_id, role)
  select i.organization_id, new.id, i.role
    from public.organization_invitations i
   where lower(i.email::text) = lower(new.email) and i.accepted_at is null and i.expires_at > now()
  on conflict (organization_id, user_id) do nothing;
  update public.organization_invitations set accepted_at = now()
   where lower(email::text) = lower(new.email) and accepted_at is null and expires_at > now();

  if company is not null then
    base := left(coalesce(nullif(public.slugify(company), ''), 'org'), 50);
    if char_length(base) < 2 then base := base || '-org'; end if;
    candidate := base;
    while exists (select 1 from public.organizations where slug = candidate) loop
      n := n + 1;
      candidate := base || '-' || n;
    end loop;
    insert into public.organizations (name, slug, created_by, email)
    values (company, candidate, new.id, new.email)
    returning id into new_org;
    insert into public.organization_members (organization_id, user_id, role)
    values (new_org, new.id, 'owner');
  end if;

  update public.profiles p
     set default_organization_id = (
       select m.organization_id from public.organization_members m
        where m.user_id = new.id order by (m.role = 'owner') desc, m.created_at limit 1)
   where p.id = new.id;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
