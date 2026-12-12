-- Visninger for dashboardet og lagringsbøtte for bilder.

-- security_invoker: visningen respekterer RLS for den som spør.
create view public.booking_overview with (security_invoker = true) as
select
  b.*,
  p.name as property_name,
  p.cover_image_url as property_image,
  u.name as unit_name,
  g.full_name as guest_name,
  g.email as guest_email,
  g.phone as guest_phone
from public.bookings b
join public.properties p on p.id = b.property_id
join public.units u on u.id = b.unit_id
left join public.guests g on g.id = b.guest_id;

-- Nøkkeltall per måned per eiendom (belegg, inntekt, ADR).
create view public.property_monthly_stats with (security_invoker = true) as
with months as (
  select p.id as property_id, p.organization_id, m::date as month
  from public.properties p
  cross join generate_series(date_trunc('month', current_date) - interval '12 months',
                             date_trunc('month', current_date) + interval '6 months', interval '1 month') m
),
nights as (
  select b.property_id, date_trunc('month', d)::date as month,
         count(*) as booked_nights,
         sum(b.accommodation_amount / nullif(b.nights, 0)) as revenue
  from public.bookings b
  cross join lateral generate_series(b.check_in, b.check_out - 1, interval '1 day') d
  where b.kind = 'reservation' and b.status not in ('cancelled', 'no_show', 'inquiry')
  group by 1, 2
)
select
  m.organization_id,
  m.property_id,
  m.month,
  (date_trunc('month', m.month) + interval '1 month' - interval '1 day')::date - m.month + 1 as days_in_month,
  coalesce(n.booked_nights, 0) as booked_nights,
  round(coalesce(n.booked_nights, 0)::numeric * 100 /
        ((date_trunc('month', m.month) + interval '1 month' - interval '1 day')::date - m.month + 1), 1) as occupancy_pct,
  round(coalesce(n.revenue, 0), 2) as revenue,
  round(coalesce(n.revenue, 0) / nullif(n.booked_nights, 0), 2) as adr
from months m
left join nights n on n.property_id = m.property_id and n.month = m.month;

-- Bildebøtte. Filsti: <organization_id>/<property_id>/<fil>.
insert into storage.buckets (id, name, public)
values ('property-photos', 'property-photos', true)
on conflict (id) do nothing;

create policy "medlemmer laster opp eiendomsbilder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'property-photos' and public.can_manage(((storage.foldername(name))[1])::uuid));
create policy "medlemmer endrer eiendomsbilder" on storage.objects
  for update to authenticated
  using (bucket_id = 'property-photos' and public.can_manage(((storage.foldername(name))[1])::uuid));
create policy "medlemmer sletter eiendomsbilder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'property-photos' and public.can_manage(((storage.foldername(name))[1])::uuid));
