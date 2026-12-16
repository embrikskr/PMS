import clsx from "clsx";
import { PageTitle, Panel, Pill } from "@/components/payments/ui";
import { systemChecks, type SystemCheck } from "@/lib/admin/system";
import { requireAdminPage } from "../guard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Systemstatus" };

const LEVEL: Record<SystemCheck["level"], { label: string; tone: "red" | "amber" | "neutral" }> = {
  required: { label: "Må på plass", tone: "red" },
  recommended: { label: "Anbefalt", tone: "amber" },
  later: { label: "Senere", tone: "neutral" },
};

/** Hva er satt opp (Vercel-variabler og database), og hva mangler før kundene kommer. */
export default async function SystemPage() {
  await requireAdminPage();
  const checks = await systemChecks();
  const groups = [...new Set(checks.map((c) => c.group))];
  const missing = checks.filter((c) => !c.ok && c.level === "required").length;

  return (
    <div>
      <PageTitle title="Systemstatus" />
      <p className="-mt-2 mb-6 text-sm text-muted">
        {missing === 0 ? "Alt som må på plass er satt opp." : `${missing} ting må på plass. Verdiene legges inn i Vercel under Settings → Environment Variables, og gjelder etter neste publisering.`}
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <Panel key={g}>
            <h2 className="px-5 pt-4 pb-2 text-[15px] font-semibold">{g}</h2>
            <ul className="divide-y divide-sand-200 text-sm">
              {checks
                .filter((c) => c.group === g)
                .map((c) => (
                  <li key={c.id} className="flex gap-3 px-5 py-3">
                    <span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", c.ok ? "bg-emerald-600" : c.level === "required" ? "bg-rose-600" : c.level === "recommended" ? "bg-sol-400" : "bg-sand-300")} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{c.label}</span>
                        {c.ok ? <span className="text-xs text-emerald-700">{c.detail ?? "OK"}</span> : <Pill tone={LEVEL[c.level].tone}>{LEVEL[c.level].label}</Pill>}
                      </div>
                      {!c.ok && c.hint && <p className="mt-0.5 text-muted">{c.hint}</p>}
                    </div>
                  </li>
                ))}
            </ul>
          </Panel>
        ))}
      </div>
    </div>
  );
}
