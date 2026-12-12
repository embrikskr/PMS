-- Tester for betaling og fakturering (kjøres etter 10_rls.sql av run.sh).
\set ON_ERROR_STOP 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'TEST FEILET: %', msg; end if; end $$;

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'pia@example.no', '{"full_name":"Pia Pay","company_name":"Pia Utleie AS"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'per@example.no', '{"full_name":"Per Annen","company_name":"Per Hytter"}');

-- Som Pia: eiendom, gjest og booking
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
insert into public.properties (organization_id, name, type, base_price, max_guests, status, municipality_code)
select id, 'Pias hytte', 'cabin', 2000, 4, 'active', '5501' from public.organizations;
insert into public.bookings (organization_id, unit_id, check_in, check_out, channel, source, accommodation_amount, total_amount)
select u.organization_id, u.id, current_date + 30, current_date + 32, 'direct', 'manual', 4000, 4000 from public.units u;

insert into public.payments (organization_id, booking_id, property_id, currency, amount_minor, description, guest_name, stay, quote)
select b.organization_id, b.id, b.property_id, 'NOK', 400000, 'Pias hytte, 2 netter', 'Ola', '{}'::jsonb, '{}'::jsonb
from public.bookings b;
select pg_temp.assert((select count(*) from public.payments) = 1, 'Pia ser sin betaling');

-- Webhook (service_role) trekker beløpet -> bookings.paid_amount oppdateres
reset role;
set role service_role;
update public.payments set status = 'paid', authorized_minor = 400000, captured_minor = 400000, provider = 'vipps';
select pg_temp.assert((select paid_amount from public.bookings b join public.payments p on p.booking_id = b.id) = 4000, 'paid_amount etter capture');
update public.payments set refunded_minor = 100000, status = 'partially_refunded';
select pg_temp.assert((select paid_amount from public.bookings b join public.payments p on p.booking_id = b.id) = 3000, 'paid_amount etter refusjon');

-- Kan ikke refundere mer enn trukket
do $$ begin
  update public.payments set refunded_minor = 999999;
  raise exception 'TEST FEILET: refusjon over trukket ble godtatt';
exception when check_violation then null; end $$;

-- Idempotente webhooks
insert into public.payment_events (organization_id, payment_id, provider, type, external_id, payload)
select organization_id, id, 'vipps', 'epayments.payment.captured.v1', 'evt-1', '{}' from public.payments;
do $$ begin
  insert into public.payment_events (organization_id, payment_id, provider, type, external_id, payload)
  select organization_id, id, 'vipps', 'epayments.payment.captured.v1', 'evt-1', '{}' from public.payments;
  raise exception 'TEST FEILET: duplikat webhook ble lagret';
exception when unique_violation then null; end $$;

-- Fakturanummer er fortløpende per org, og fakturaer kan ikke endres eller slettes
select pg_temp.assert(public.next_invoice_number(organization_id, 'invoice') = 'F-1001', 'første nummer') from public.payments;
select pg_temp.assert(public.next_invoice_number(organization_id, 'credit_note') = 'K-1002', 'andre nummer') from public.payments;
insert into public.invoices (organization_id, payment_id, kind, number, currency, seller, buyer, net_minor, vat_minor, gross_minor, vat_by_rate)
select organization_id, id, 'receipt', 'F-1001', 'NOK', '{}', '{}', 357143, 42857, 400000, '[]' from public.payments;
do $$ begin
  update public.invoices set gross_minor = 1;
  raise exception 'TEST FEILET: faktura ble endret';
exception when raise_exception then
  if sqlerrm like 'TEST FEILET%' then raise; end if;
end $$;
do $$ begin
  delete from public.invoices;
  raise exception 'TEST FEILET: faktura ble slettet';
exception when raise_exception then
  if sqlerrm like 'TEST FEILET%' then raise; end if;
end $$;

-- Abonnement oppdaterer organizations.plan
insert into public.subscriptions (organization_id, plan, status, units)
select organization_id, 'pro', 'active', 3 from public.payments;
select pg_temp.assert((select o.plan = 'pro' from public.organizations o join public.payments p on p.organization_id = o.id), 'org-plan synket');

-- Tilbud: maks ett åpent per kunde, og abonnementet kan peke på tilbudet
insert into public.billing_offers (organization_id, customer_name, plan, pricing, amount_minor, units)
select organization_id, 'Pia Utleie AS', 'business', 'per_unit', 11900, 12 from public.payments;
do $$ begin
  insert into public.billing_offers (organization_id, customer_name, plan, pricing, amount_minor, units)
  select organization_id, 'Pia Utleie AS', 'business', 'flat', 100000, 12 from public.payments;
  raise exception 'TEST FEILET: to åpne tilbud';
exception when unique_violation then null; end $$;
update public.subscriptions set offer_id = (select id from public.billing_offers), direct_booking_fee_bps = 50;

select set_config('test.pia_org', (select organization_id::text from public.payments limit 1), false);

-- Som Per: ser ingenting fra Pia og kan ikke lage betaling i Pias org
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.assert((select count(*) from public.payments) = 0, 'Per ser ikke Pias betalinger');
select pg_temp.assert((select count(*) from public.invoices) = 0, 'Per ser ikke Pias fakturaer');
select pg_temp.assert((select count(*) from public.payment_events) = 0, 'Per ser ikke Pias hendelser');
select pg_temp.assert((select count(*) from public.subscriptions) = 0, 'Per ser ikke Pias abonnement');
do $$ begin
  insert into public.payments (organization_id, currency, amount_minor, description, guest_name, stay, quote)
  values (current_setting('test.pia_org')::uuid, 'NOK', 100, 'x', 'x', '{}', '{}');
  raise exception 'TEST FEILET: Per skrev i Pias org';
exception when insufficient_privilege then null; end $$;
select pg_temp.assert((select count(*) from public.billing_offers) = 0, 'Per ser ikke Pias tilbud');
-- Per kan be om tilbud for egen org, men ikke lage tilbud selv
insert into public.quote_requests (organization_id, units, contact_name, email)
select id, 8, 'Per', 'per@example.no' from public.organizations;
select pg_temp.assert((select count(*) from public.quote_requests) = 1, 'Per ser egen forespørsel');
do $$ begin
  insert into public.billing_offers (organization_id, customer_name, plan, pricing, amount_minor, units)
  values ((select id from public.organizations limit 1), 'Per', 'business', 'flat', 1, 8);
  raise exception 'TEST FEILET: klient laget tilbud';
exception when insufficient_privilege then null; end $$;
-- Klienten kan ikke skrive fakturaer direkte
do $$ begin
  insert into public.invoices (organization_id, kind, number, currency, seller, buyer, net_minor, vat_minor, gross_minor, vat_by_rate)
  values ((select id from public.organizations limit 1), 'invoice', 'X-1', 'NOK', '{}', '{}', 1, 0, 1, '[]');
  raise exception 'TEST FEILET: klient skrev faktura';
exception when insufficient_privilege then null; end $$;
reset role;
