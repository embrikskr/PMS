-- Ny type henvendelse: «tilgang» (besøkende som vil bli kunde, se /bli-kunde).
alter table public.leads drop constraint if exists leads_kind_check;
alter table public.leads add constraint leads_kind_check check (kind in ('kontakt', 'demo', 'tilbud', 'partner', 'tilgang'));
