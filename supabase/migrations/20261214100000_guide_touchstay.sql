-- Gjesteguide på nivå med Touch Stay:
--  * AI-oversettelser av vertens tekst per gjestespråk (guidebooks.translations).
--  * Wi-Fi-passord og fast dørkode deles ikke lenger offentlig. Den offentlige funksjonen fjerner
--    facts.doorCode alltid, og facts.wifiPassword med mindre verten har valgt facts.wifiVisibility = 'always'.
--    Serveren henter dem med service_role når gjesten åpner sin personlige lenke på innsjekkdagen.
--  * Funksjonen returnerer også organization_id og property_id, så gjestesiden kan finne bookingen,
--    smartlåsen og tilleggsbutikken.

alter table public.guidebooks add column if not exists translations jsonb not null default '{}'::jsonb;

create or replace function public.get_published_guidebook(token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object(
           'id', g.id, 'title', g.title, 'intro', g.intro, 'cover_image_url', coalesce(g.cover_image_url, p.cover_image_url),
           'language', g.language,
           'facts', case when g.facts->>'wifiVisibility' = 'always'
                         then g.facts - 'doorCode'
                         else g.facts - 'doorCode' - 'wifiPassword' end,
           'sections', g.sections, 'translations', g.translations, 'updated_at', g.updated_at,
           'organization_id', g.organization_id, 'property_id', g.property_id,
           'property', jsonb_build_object('name', p.name, 'city', p.city, 'latitude', p.latitude, 'longitude', p.longitude),
           'organization', jsonb_build_object('name', o.name))
    into result
    from public.guidebooks g
    join public.properties p on p.id = g.property_id
    join public.organizations o on o.id = g.organization_id
   where g.share_token = token and g.published;
  if result is not null then
    update public.guidebooks set view_count = view_count + 1 where share_token = token;
  end if;
  return result;
end;
$$;
revoke all on function public.get_published_guidebook(text) from public;
grant execute on function public.get_published_guidebook(text) to anon, authenticated;
