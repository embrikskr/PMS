-- Ingen gratis prøveperiode og ingen gratis plan (bestemt av Embrik).
--
-- Enum-en public.subscription_plan har verdiene trial, starter, pro, business. Appen
-- (src/lib/billing/plans.ts og subscriptions.ts) bruker 'trial' som «ingen plan valgt ennå»: da vises
-- «abonnement mangler» og ingenting ser ut som en prøveperiode. starter/pro/business ville gitt en ny,
-- ubetalt organisasjon utseendet av en betalt plan. Derfor beholdes 'trial' som standard for plan,
-- mens alt som faktisk ga en prøveperiode fjernes: utløpsdatoen og «trialing» som standardstatus.

comment on type public.subscription_plan is
  'trial = ingen plan valgt (ikke en prøveperiode). starter = Start, pro = Proff, business = Byrå.';

alter table public.organizations alter column plan set default 'trial';
alter table public.organizations alter column trial_ends_at drop default;

-- Organisasjoner uten abonnement skal ikke ha en prøvedato hengende igjen.
update public.organizations o
   set trial_ends_at = null
 where o.trial_ends_at is not null
   and not exists (
     select 1 from public.subscriptions s
      where s.organization_id = o.id and s.trial_ends_at is not null
   );

-- En abonnementsrad uten oppgitt status er «ikke fullført» (appen viser «abonnement mangler»), ikke prøve.
alter table public.subscriptions alter column status set default 'incomplete';

-- Tilbud kan ikke lenger gi prøvedager.
update public.billing_offers set trial_days = 0 where trial_days <> 0 and accepted_at is null;
alter table public.billing_offers drop constraint if exists billing_offers_no_trial;
alter table public.billing_offers add constraint billing_offers_no_trial check (trial_days = 0) not valid;
