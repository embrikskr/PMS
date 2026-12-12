"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, PageHeader, Progress } from "@/components/app/ui";
import { AiThread } from "@/components/app/AiDrawer";
import { AI_LEVEL_TEXT, AiLevel, useAiLevel } from "@/components/app/AiLevel";
import { ALWAYS_HOST, SEMI_AUTO_RULES } from "@/lib/autopilot/policy";

type Status = {
  configured: boolean;
  demo: boolean;
  plan: string;
  usage: { calls: number; inputTokens: number; outputTokens: number; byTask: Record<string, number> };
  quota: { ok: boolean; used: number; limit: number; remaining: number; resetsAt: string };
};

const TASK_LABEL: Record<string, string> = {
  reply: "Svarforslag til gjester",
  summary: "Sammendrag av samtaler",
  translate: "Oversettelse",
  brief: "Morgenbrief",
  chat: "Spørsmål til Los",
  pricing: "Prisforslag",
  listing: "Annonsetekst",
  website: "Tekst til nettsiden",
  review: "Svar på anmeldelser",
  automation_personalize: "Automatiske meldinger",
  automation_draft: "Utkast til automatisering",
};

const nb = new Intl.NumberFormat("nb-NO");

function Usage() {
  const [s, setS] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/ai")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setS)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <Card className="p-5 text-sm text-muted">Kunne ikke hente forbruket akkurat nå.</Card>;
  if (!s) return <Card className="p-5"><div className="h-3 w-2/3 animate-pulse rounded bg-sand-200" /></Card>;

  const pct = s.quota.limit > 0 ? Math.min(100, Math.round((s.quota.used / s.quota.limit) * 100)) : 0;
  const resets = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(s.quota.resetsAt));
  const tasks = Object.entries(s.usage.byTask).sort((a, b) => b[1] - a[1]);
  return (
    <Card className="space-y-4 p-5">
      <div>
        <p className="text-sm font-semibold">Forbruk denne måneden</p>
        {!s.configured && (
          <p className="mt-2 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">
            AI er ikke satt opp ennå{s.demo ? " i denne demoen. Svar merket «Eksempel» er ikke laget av AI." : ". Ingen AI-funksjoner gir svar før det er på plass."}
          </p>
        )}
      </div>
      <div>
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-display text-2xl font-semibold text-fjord-900">{nb.format(s.quota.used)}</span>
          <span className="text-muted">av {nb.format(s.quota.limit)} AI-kall{s.demo ? "" : ` (${s.plan})`}</span>
        </div>
        <Progress value={pct} className="mt-2" color={pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-sol-400" : "bg-fjord-500"} />
        <p className="mt-2 text-xs text-muted">
          {s.quota.ok ? `${nb.format(s.quota.remaining)} igjen. ` : "Kvoten er brukt opp. AI-funksjonene er på pause. "}
          Kvoten fylles på igjen {resets}.
        </p>
      </div>
      {tasks.length > 0 && (
        <ul className="space-y-1.5 border-t border-sand-200 pt-3 text-sm">
          {tasks.map(([task, n]) => (
            <li key={task} className="flex justify-between">
              <span className="text-muted">{TASK_LABEL[task] ?? task}</span>
              <span className="font-medium tabular-nums">{nb.format(n)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        Ett kall er ett svar fra Los. Morgenbriefen lages én gang per dag, og oversettelser og sammendrag lagres, så de teller bare første gang.
      </p>
    </Card>
  );
}

function Level() {
  const { semi, setSemi, error, saving } = useAiLevel();
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">Svar til gjester</p>
        <AiLevel semi={semi} onChange={setSemi} disabled={saving} label="AI-nivå for gjestesvar" />
      </div>
      <p className="text-sm text-muted">{semi ? AI_LEVEL_TEXT.semi : AI_LEVEL_TEXT.draft}</p>
      {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
      <div className="border-t border-sand-200 pt-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">På Halvautomatisk sendes et svar selv bare når</p>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink/85">
          {SEMI_AUTO_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">{ALWAYS_HOST}</p>
      </div>
      <Link href="/app/innboks" className="block text-xs font-medium text-fjord-600 hover:underline">Gå til innboksen</Link>
    </Card>
  );
}

export default function AiPage() {
  return (
    <div>
      <PageHeader title="Los" />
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
