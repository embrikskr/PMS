-- GDPR: logg over eksport/sletting av gjestedata, og anonymisering av en gjest i én transaksjon.
-- Bare eier og administrator kan eksportere, slette og lese loggen.

create table if not exists public.gdpr_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('guest_export', 'guest_erase', 'org_export')),
  guest_id uuid,                                  -- uten fremmednøkkel: loggen skal overleve gjesten
  requested_by uuid references auth.users(id) on delete set null,
  requested_by_email text,
  details jsonb not null default '{}'::jsonb,     -- antall rader o.l., aldri persondata om gjesten
  created_at timestamptz not null default now()
);
create index if not exists gdpr_requests_org_idx on public.gdpr_requests(organization_id, created_at desc);

alter table public.gdpr_requests enable row level security;

drop policy if exists "eier og admin leser" on public.gdpr_requests;
create policy "eier og admin leser" on public.gdpr_requests
  for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]));

drop policy if exists "eier og admin logger" on public.gdpr_requests;
create policy "eier og admin logger" on public.gdpr_requests
  for insert to authenticated
  with check (
    public.has_org_role(organization_id, array['owner','admin']::public.org_role[])
    and requested_by = (select auth.uid())
  );
-- Ingen update/delete-policy: loggen kan ikke endres av brukere.

alter table public.guests add column if not exists anonymized_at timestamptz;

-- Anonymiserer en gjest: fjerner navn, kontaktopplysninger, notater og meldingsinnhold.
-- Bookinger og beløp beholdes (bokføringsloven: 5 år). Fakturaer er bokføringsbilag og røres ikke.
-- Avvises når gjesten har et pågående eller kommende opphold: da trengs opplysningene for å gjennomføre avtalen.
create or replace function public.gdpr_anonymize_guest(p_guest uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_done timestamptz;
  v_bookings uuid[];
  v_convs uuid[];
  n_messages int := 0;
  n_payments int := 0;
begin
  select organization_id, anonymized_at into v_org, v_done from public.guests where id = p_guest;
  if v_org is null then
    raise exception 'Fant ikke gjesten' using errcode = 'P0002';
  end if;
  if not public.has_org_role(v_org, array['owner','admin']::public.org_role[]) then
    raise exception 'Bare eier og administrator kan slette gjestedata' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.bookings b
     where b.guest_id = p_guest and b.organization_id = v_org
       and b.status not in ('cancelled', 'no_show')
       and b.check_out >= current_date
  ) then
    raise exception 'Gjesten har et pågående eller kommende opphold' using errcode = 'P0001', hint = 'active_booking';
  end if;

  select coalesce(array_agg(id), '{}') into v_bookings
    from public.bookings where guest_id = p_guest and organization_id = v_org;
  select coalesce(array_agg(id), '{}') into v_convs
    from public.conversations
   where organization_id = v_org and (guest_id = p_guest or booking_id = any(v_bookings));

  update public.guests
     set first_name = 'Anonymisert', last_name = 'gjest', email = null, phone = null, city = null,
         date_of_birth = null, notes = null, tags = '{}', marketing_consent = false,
         anonymized_at = coalesce(v_done, now())
   where id = p_guest;

  update public.bookings
     set guest_note = null, internal_note = null, raw = null
   where id = any(v_bookings);

  update public.messages
     set body = '[Slettet]', translated_body = null, attachments = '[]'::jsonb, error = null
   where organization_id = v_org and conversation_id = any(v_convs);
  get diagnostics n_messages = row_count;

  update public.conversations
     set subject = null, last_message_preview = null
   where id = any(v_convs);

  update public.payments
     set guest_name = 'Anonymisert gjest', guest_email = null, guest_phone = null,
         stripe_customer_id = null, stripe_payment_method_id = null
   where organization_id = v_org and booking_id = any(v_bookings);
  get diagnostics n_payments = row_count;

  -- Tabeller fra senere migrasjoner (funksjonen kjøres først når alle finnes).
  -- Depositum på kort: navnet fjernes, beløp og status beholdes.
  update public.deposit_holds
     set guest_name = 'Anonymisert gjest', stripe_customer_id = null, stripe_payment_method_id = null
   where organization_id = v_org and booking_id = any(v_bookings);

  -- Direktebooking: kontaktinfo og ip-hash fjernes, og portal-lenken gjesten fikk slutter å virke.
  update public.booking_holds
     set guest_name = 'Anonymisert gjest', guest_email = '', guest_phone = null, ip_hash = null,
         portal_token = 'slettet-' || pg_catalog.gen_random_uuid()::text
   where organization_id = v_org and booking_id = any(v_bookings);

  -- AI-sammendrag av samtalene inneholder det gjesten skrev.
  delete from public.conversation_summaries
   where organization_id = v_org and conversation_id = any(v_convs);

  update public.guest_verifications
     set expected_name = '', verified_name = null, birthdate = null, age_at_check_in = null,
         subject_hash = null, pending = null, note = null
   where organization_id = v_org and booking_id = any(v_bookings);

  update public.lock_access_codes
     set name = 'Anonymisert gjest'
   where organization_id = v_org and booking_id = any(v_bookings) and kind = 'guest';

  update public.reviews
     set reviewer_name = null
   where organization_id = v_org and (guest_id = p_guest or booking_id = any(v_bookings));

  delete from public.notifications
   where organization_id = v_org and booking_id = any(v_bookings);

  update public.automation_runs
     set results = '[]'::jsonb
   where organization_id = v_org and booking_id = any(v_bookings);

  update public.activity_log
     set summary = null, data = '{}'::jsonb
   where organization_id = v_org
     and ((entity_type = 'guest' and entity_id = p_guest)
       or (entity_type = 'booking' and entity_id = any(v_bookings)));

  insert into public.gdpr_requests (organization_id, kind, guest_id, requested_by, requested_by_email, details)
  values (
    v_org, 'guest_erase', p_guest, (select auth.uid()),
    (select email from auth.users where id = (select auth.uid())),
    jsonb_build_object('bookings', coalesce(array_length(v_bookings, 1), 0), 'messages', n_messages, 'payments', n_payments)
  );

  return jsonb_build_object(
    'bookings', coalesce(array_length(v_bookings, 1), 0),
    'conversations', coalesce(array_length(v_convs, 1), 0),
    'messages', n_messages,
    'payments', n_payments
  );
end;
$$;

revoke all on function public.gdpr_anonymize_guest(uuid) from public, anon;
grant execute on function public.gdpr_anonymize_guest(uuid) to authenticated;
