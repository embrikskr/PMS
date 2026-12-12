-- Dashbordet lagrer ordentlig: ekstra eiendomsfelt og fornyelse av invitasjoner.

-- Registreringsnummer for korttidsutleie og kommunenavn (kommunenummeret ligger i municipality_code).
alter table public.properties add column if not exists registration_number text;
alter table public.properties add column if not exists municipality text;

-- Eier/admin kan fornye (forlenge) en invitasjon. Rollen kan aldri bli eier (check på tabellen).
drop policy if exists "admin fornyer invitasjoner" on public.organization_invitations;
create policy "admin fornyer invitasjoner" on public.organization_invitations
  for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]))
  with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));

-- Én ventende invitasjon per e-post per organisasjon.
create unique index if not exists organization_invitations_pending_uniq
  on public.organization_invitations (organization_id, lower(email::text))
  where accepted_at is null;

-- Vern mot å stå uten eier: siste eier kan ikke fjernes eller nedgraderes (gjelder også forbi RLS).
create or replace function public.protect_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- Når hele organisasjonen slettes (cascade) finnes den ikke lenger: slipp gjennom.
    if not exists (select 1 from public.organizations o where o.id = old.organization_id) then
      return coalesce(new, old);
    end if;
    -- Samme når brukerkontoen slettes (cascade fra auth.users).
    if tg_op = 'DELETE' and not exists (select 1 from auth.users u where u.id = old.user_id) then
      return old;
    end if;
    if not exists (
      select 1 from public.organization_members m
      where m.organization_id = old.organization_id and m.role = 'owner' and m.id <> old.id
    ) then
      raise exception 'Organisasjonen må ha minst én eier';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists organization_members_protect_last_owner on public.organization_members;
create trigger organization_members_protect_last_owner
  before update or delete on public.organization_members
  for each row execute function public.protect_last_owner();

-- Medlemmer kan liste egne eiendomsbilder (offentlig visning går via bøttas offentlige URL).
drop policy if exists "medlemmer leser eiendomsbilder" on storage.objects;
create policy "medlemmer leser eiendomsbilder" on storage.objects
  for select to authenticated
  using (bucket_id = 'property-photos' and public.is_org_member(((storage.foldername(name))[1])::uuid));

-- En eier kan fjerne en annen eier (siste eier er vernet av triggeren over).
drop policy if exists "eier fjerner eiere" on public.organization_members;
create policy "eier fjerner eiere" on public.organization_members
  for delete to authenticated
  using (public.has_org_role(organization_id, array['owner']::public.org_role[]));
