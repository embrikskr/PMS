import { Overview, type ExtraAttention } from "./Overview";

export const dynamic = "force-dynamic";

/**
 * Oversikten. Alt innhold bygges fra datalaget (useData) i Overview.
 *
 * KOBLING (koordinator):
 *  - Dobbeltbooking: hent `await listOpenConflicts(orgId)` fra "@/lib/channels" (og kall gjerne
 *    `syncIfStale(orgId)` først), og legg hver konflikt i `extraAttention` som
 *    { id, kind: "conflict", urgent: true, title, detail, href: "/app/kanaler", cta: "Se konflikt" }.
 *    Mislykket synk: samme liste med kind: "sync".
 *  - Kom i gang: send `onboarding={<OnboardingChecklist />}` fra dashbord-agenten.
 */
export default async function OverviewPage() {
  const extraAttention: ExtraAttention[] = [];
  return <Overview extraAttention={extraAttention} />;
}
