"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, PageHeader, Progress } from "@/components/app/ui";
import { AiThread } from "@/components/app/AiDrawer";
import { AiLevel, useAiLevel } from "@/components/app/AiLevel";
import { useAppT } from "@/components/app/AppI18n";
import { aiText } from "@/i18n/messages/app/ai";
import { getNumberLocale, num } from "@/lib/app/format";

type Status = {
  configured: boolean;
  demo: boolean;
  plan: string;
  usage: { calls: number; inputTokens: number; outputTokens: number; byTask: Record<string, number> };
  quota: { ok: boolean; used: number; limit: number; remaining: number; resetsAt: string };
};

function Usage() {
  const { locale } = useAppT();
  const t = aiText[locale];
  const taskLabel = t.tasks as Record<string, string>;
  const [s, setS] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/ai")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setS)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <Card className="p-5 text-sm text-muted">{t.usageFailed}</Card>;
  if (!s) return <Card className="p-5"><div className="h-3 w-2/3 animate-pulse rounded bg-sand-200" /></Card>;

  const pct = s.quota.limit > 0 ? Math.min(100, Math.round((s.quota.used / s.quota.limit) * 100)) : 0;
  const resets = new Intl.DateTimeFormat(getNumberLocale(), { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(s.quota.resetsAt));
  const tasks = Object.entries(s.usage.byTask).sort((a, b) => b[1] - a[1]);
  return (
    <Card className="space-y-4 p-5">
      <div>
        <p className="text-sm font-semibold">{t.usageTitle}</p>
        {!s.configured && (
          <p className="mt-2 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">
            {t.notConfigured(s.demo)}
          </p>
        )}
      </div>
      <div>
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-display text-2xl font-semibold text-fjord-900">{num(s.quota.used)}</span>
          <span className="text-muted">{t.ofCalls(num(s.quota.limit), s.demo ? null : s.plan)}</span>
        </div>
        <Progress value={pct} className="mt-2" color={pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-sol-400" : "bg-fjord-500"} />
        <p className="mt-2 text-xs text-muted">
          {s.quota.ok ? t.remaining(num(s.quota.remaining)) : t.quotaUsed}
          {t.resets(resets)}
        </p>
      </div>
      {tasks.length > 0 && (
        <ul className="space-y-1.5 border-t border-sand-200 pt-3 text-sm">
          {tasks.map(([task, n]) => (
            <li key={task} className="flex justify-between">
              <span className="text-muted">{taskLabel[task] ?? task}</span>
              <span className="font-medium tabular-nums">{num(n)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        {t.callExplain}
      </p>
    </Card>
  );
}

function Level() {
  const { semi, setSemi, error, saving } = useAiLevel();
  const { locale } = useAppT();
  const t = aiText[locale];
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">{t.guestReplies}</p>
        <AiLevel semi={semi} onChange={setSemi} disabled={saving} label={t.aiLevelLabel} hints={t.level} />
      </div>
      <p className="text-sm text-muted">{semi ? t.level.semi : t.level.draft}</p>
      {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
      <div className="border-t border-sand-200 pt-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t.semiHeading}</p>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink/85">
          {t.semiRules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">{t.alwaysHost}</p>
      </div>
      <Link href="/app/innboks" className="block text-xs font-medium text-fjord-600 hover:underline">{t.goToInbox}</Link>
    </Card>
  );
}

export default function AiPage() {
  const { locale } = useAppT();
  return (
    <div>
      <PageHeader title={aiText[locale].title} translated />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="h-[calc(100vh-14rem)] min-h-[520px] overflow-hidden bg-sand-50">
          <AiThread />
        </Card>
        <div className="space-y-4">
          <Usage />
          <Level />
        </div>
      </div>
    </div>
  );
}
