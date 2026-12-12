"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowRight, Bot, CheckCircle2, Clock, Loader2, Pencil, Play, Plus, Sparkles, Trash2, Wand2, XCircle, Zap, MinusCircle, CalendarClock, FileText, History, Workflow, Copy } from "lucide-react";
import { Badge, Button, Card, CardHeader, Empty, PageHeader, Tabs, Toggle } from "@/components/app/ui";
import type { AppNotification, MessageTemplate } from "@/lib/automations/store";
import type { Action, Automation, AutomationRun } from "@/lib/automations/types";
import { VARIABLES } from "@/lib/automations/variables";
import { deleteTemplateAction, draftFromTextAction, runNowAction, saveTemplateAction, toggleAutomationAction } from "./actions";
import { actionIcon, describeAction, fmtDateTime, fmtRelative } from "./shared";

export interface UpcomingItem {
  automationId: string;
  name: string;
  dueAt: string;
  trigger: string;
  bookingCode?: string;
  guestName?: string;
  propertyName?: string;
  actions: Action[];
}

interface PresetCard {
  preset: string;
  name: string;
  blurb: string;
  trigger: string;
  actions: Action[];
}

type Tab = "flyter" | "kommende" | "logg" | "maler";

export const DRAFT_KEY = "fjordly:automation-draft";

export function AutomationsView(props: {
  mode: "demo" | "live";
  canEdit: boolean;
  automations: (Automation & { triggerLabel: string })[];
  runs: AutomationRun[];
  upcoming: UpcomingItem[];
  templates: MessageTemplate[];
  notifications: AppNotification[];
  presets: PresetCard[];
}) {
  const [tab, setTab] = useState<Tab>("flyter");
  const active = props.automations.filter((a) => a.enabled).length;
  const sent30 = props.runs.filter((r) => r.status === "success" && Date.now() - new Date(r.executedAt).getTime() < 30 * 86_400_000).length;
  const failed = props.runs.filter((r) => r.status === "failed").length;

  return (
    <div>
      <PageHeader
        title="Automatisering"
        subtitle="La Fjordly ta seg av rutinene, fra første melding til vask og anmeldelse."
        actions={
          props.canEdit && (
            <Link href="/app/automatisering/ny">
              <Button variant="primary">
                <Plus className="h-4 w-4" />
                Ny automatisering
              </Button>
            </Link>
          )
        }
      />

      <NaturalLanguage canEdit={props.canEdit} />

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <MiniStat label="Aktive flyter" value={`${active} av ${props.automations.length}`} />
        <MiniStat label="Kjøringer siste 30 dager" value={String(sent30)} />
        <MiniStat label="Planlagt neste 7 dager" value={String(props.upcoming.length)} />
        <MiniStat label="Feilet" value={String(failed)} tone={failed ? "red" : undefined} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "flyter", label: "Arbeidsflyter", count: props.automations.length },
          { id: "kommende", label: "Kommende", count: props.upcoming.length },
          { id: "logg", label: "Kjørelogg" },
          { id: "maler", label: "Meldingsmaler", count: props.templates.length },
        ]}
      />

      <div className="mt-4">
        {tab === "flyter" && <FlowList {...props} />}
        {tab === "kommende" && <UpcomingList items={props.upcoming} />}
        {tab === "logg" && <RunLog runs={props.runs} canEdit={props.canEdit} notifications={props.notifications} />}
        {tab === "maler" && <Templates templates={props.templates} canEdit={props.canEdit} />}
      </div>

      {props.mode === "demo" && (
        <p className="mt-6 text-xs text-muted">Demomodus: endringer lagres bare til serveren startes på nytt, og meldinger sendes ikke på ekte.</p>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: "red" }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${tone === "red" ? "text-rose-600" : "text-ink"}`}>{value}</p>
    </Card>
  );
}

function NaturalLanguage({ canEdit }: { canEdit: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const examples = [
    "Send veibeskrivelse på SMS 2 dager før innsjekk kl 14",
    "Varsle meg på SMS når en gjest skriver om lekkasje",
    "Lag vaskeoppgave dagen etter utsjekk for bookinger på minst 7 netter",
  ];
  const submit = () =>
    start(async () => {
      setError(null);
      const r = await draftFromTextAction(text);
      if (!r.ok) return setError(r.error);
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(r.data.draft));
      router.push(`/app/automatisering/ny?fra=tekst&kilde=${r.data.source}`);
    });
  if (!canEdit) return null;
  return (
    <Card className="mb-6 overflow-hidden border-fjord-900/[0.08]">
      <div className="bg-[linear-gradient(120deg,#f3f0ff,#eef6f5)] p-5">
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-fjord-900">
          <Bot className="h-5 w-5 text-sol-500" />
          Lag automatisering med vanlige ord
        </p>
        <p className="mt-1 text-sm text-ink/70">Beskriv hva som skal skje og når. Du får et utkast du kan se over før det slås på.</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="F.eks. «Send påminnelse om å fyre i peisen dagen før innsjekk kl 18»"
            className="h-10 flex-1 rounded-md bg-white px-3 text-sm ring-1 ring-sand-300 focus:outline-none focus:ring-2 focus:ring-sol-400"
          />
          <Button variant="ai" type="submit" disabled={pending || text.trim().length < 5}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Lag utkast
          </Button>
        </form>
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {examples.map((x) => (
            <button key={x} onClick={() => setText(x)} className="cursor-pointer rounded-full bg-white/70 px-2.5 py-1 text-xs text-ink/70 ring-1 ring-sand-200 hover:bg-white">
              {x}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

function FlowList({ automations, presets, canEdit }: { automations: (Automation & { triggerLabel: string })[]; presets: PresetCard[]; canEdit: boolean }) {
  const router = useRouter();
  const [state, setState] = useState(() => Object.fromEntries(automations.map((a) => [a.id, a.enabled])));
  const [, start] = useTransition();
  const toggle = (id: string, on: boolean) => {
    setState((s) => ({ ...s, [id]: on }));
    start(async () => {
      const r = await toggleAutomationAction(id, on);
      if (!r.ok) setState((s) => ({ ...s, [id]: !on }));
      router.refresh();
    });
  };
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Arbeidsflyter" subtitle={`${Object.values(state).filter(Boolean).length} av ${automations.length} aktive`} icon={<Workflow className="h-4 w-4 text-fjord-500" />} />
        {automations.length === 0 ? (
          <Empty icon={<Workflow className="h-5 w-5" />} title="Ingen automasjoner ennå" text="Start med en oppskrift under, eller lag din egen." />
        ) : (
          <ul className="divide-y divide-sand-100">
            {automations.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-fjord-50 text-fjord-600">{a.actions[0] ? actionIcon(a.actions[0]) : <Zap className="h-4 w-4" />}</span>
                <Link href={`/app/automatisering/${a.id}`} className="min-w-[180px] flex-1 group">
                  <p className="text-sm font-semibold group-hover:underline">{a.name}</p>
                  <p className="text-xs text-muted">
                    {a.runCount} {a.runCount === 1 ? "kjøring" : "kjøringer"}
                    {a.lastRunAt ? ` · sist ${fmtRelative(a.lastRunAt)}` : ""}
                  </p>
                </Link>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="blue">
                    <Zap className="h-3 w-3" />
                    {a.triggerLabel}
                  </Badge>
                  {a.conditions.length > 0 && (
                    <>
                      <ArrowRight className="h-3.5 w-3.5 text-muted" />
                      <Badge>
                        {a.conditions.length} {a.conditions.length === 1 ? "betingelse" : "betingelser"}
                      </Badge>
                    </>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 text-muted" />
                  {a.actions.map((act, i) => (
                    <Badge key={i} tone="fjord">
                      {actionIcon(act, "h-3 w-3")}
                      {describeAction(act)}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {canEdit && (
                    <Link href={`/app/automatisering/${a.id}`} aria-label={`Rediger ${a.name}`} className="rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-ink">
                      <Pencil className="h-4 w-4" />
                    </Link>
                  )}
                  <Toggle on={!!state[a.id]} onChange={canEdit ? (v) => toggle(a.id, v) : undefined} label={a.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canEdit && presets.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Sparkles className="h-4 w-4 text-sol-500" />
            Oppskrifter
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {presets.map((p) => (
              <Link key={p.preset} href={`/app/automatisering/ny?mal=${p.preset}`}>
                <Card className="h-full p-4 transition hover:border-fjord-300 hover:shadow-md">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand-100 text-fjord-600">{p.actions[0] && actionIcon(p.actions[0])}</span>
                    <p className="text-sm font-semibold">{p.name}</p>
                  </div>
                  <p className="mt-2 text-xs text-muted">{p.blurb}</p>
                  <p className="mt-3 text-[11px] font-medium text-fjord-600">{p.trigger} → Legg til</p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function UpcomingList({ items }: { items: UpcomingItem[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, UpcomingItem[]>();
    for (const it of items) {
      const day = new Intl.DateTimeFormat("nb-NO", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Oslo" }).format(new Date(it.dueAt));
      m.set(day, [...(m.get(day) ?? []), it]);
    }
    return [...m.entries()];
  }, [items]);
  if (!items.length)
    return (
      <Card>
        <Empty icon={<CalendarClock className="h-5 w-5" />} title="Ingenting planlagt neste 7 dager" text="Når bookinger kommer inn, ser du her hva som sendes og når." />
      </Card>
    );
  return (
    <Card>
      <CardHeader title="Planlagt neste 7 dager" subtitle="Meldinger og oppgaver som vil bli laget automatisk" icon={<CalendarClock className="h-4 w-4 text-fjord-500" />} />
      {groups.map(([day, list]) => (
        <div key={day}>
          <p className="bg-sand-50 px-5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{day}</p>
          <ul className="divide-y divide-sand-100">
            {list.map((it, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="w-12 shrink-0 font-mono text-xs text-muted">
                  {new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }).format(new Date(it.dueAt))}
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-fjord-50 text-fjord-600">{it.actions[0] && actionIcon(it.actions[0], "h-3.5 w-3.5")}</span>
                <div className="min-w-[160px] flex-1">
                  <p className="font-medium">{it.name}</p>
                  <p className="text-xs text-muted">
                    {it.guestName ?? "Gjest"} · {it.propertyName} {it.bookingCode ? `· ${it.bookingCode}` : ""}
                  </p>
                </div>
                <Link href={`/app/automatisering/${it.automationId}`} className="text-xs text-fjord-600 hover:underline">
                  Se flyt
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Card>
  );
}

const STATUS_BADGE = {
  success: { tone: "green" as const, label: "Utført", icon: <CheckCircle2 className="h-3 w-3" /> },
  failed: { tone: "red" as const, label: "Feilet", icon: <XCircle className="h-3 w-3" /> },
  skipped: { tone: "neutral" as const, label: "Hoppet over", icon: <MinusCircle className="h-3 w-3" /> },
  dry_run: { tone: "violet" as const, label: "Test", icon: <Clock className="h-3 w-3" /> },
};

function RunLog({ runs, canEdit, notifications }: { runs: AutomationRun[]; canEdit: boolean; notifications: AppNotification[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"alle" | "failed" | "skipped">("alle");
  const shown = runs.filter((r) => filter === "alle" || r.status === filter);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        <CardHeader
          title="Kjørelogg"
          subtitle="Hva automasjonene har gjort, og hvorfor noe ble hoppet over"
          icon={<History className="h-4 w-4 text-fjord-500" />}
          action={
            <div className="flex items-center gap-2">
              <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-8 rounded-lg bg-white px-2 text-xs ring-1 ring-sand-300">
                <option value="alle">Alle</option>
                <option value="failed">Feilet</option>
                <option value="skipped">Hoppet over</option>
              </select>
              {canEdit && (
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await runNowAction();
                      setMsg(r.ok ? `Kjørt: ${r.data.executed} utført, ${r.data.skipped} hoppet over, ${r.data.failed} feilet` : r.error);
                      router.refresh();
                    })
                  }
                >
                  {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Kjør nå
                </Button>
              )}
            </div>
          }
        />
        {msg && <p className="px-5 pb-2 text-xs text-fjord-700">{msg}</p>}
        {shown.length === 0 ? (
          <Empty icon={<History className="h-5 w-5" />} title="Ingen kjøringer ennå" />
        ) : (
          <ul className="divide-y divide-sand-100">
            {shown.map((r) => {
              const s = STATUS_BADGE[r.status];
              return (
                <li key={r.id} className="px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge tone={s.tone}>
                      {s.icon}
                      {s.label}
                    </Badge>
                    <span className="font-medium">{r.automationName}</span>
                    <span className="ml-auto text-xs text-muted">{fmtDateTime(r.dueAt)}</span>
                  </div>
                  {r.reason && <p className="mt-1 text-xs text-muted">{r.reason}</p>}
                  {r.status !== "skipped" && r.results.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {r.results.map((x, i) => (
                        <li key={i} className={`line-clamp-1 text-xs ${x.ok ? "text-ink/70" : "text-rose-600"}`}>
                          {x.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card className="h-fit">
        <CardHeader title="Varsler fra automasjoner" />
        {notifications.length === 0 ? (
          <p className="px-5 pb-4 text-xs text-muted">Ingen varsler ennå.</p>
        ) : (
          <ul className="divide-y divide-sand-100">
            {notifications.map((n) => (
              <li key={n.id} className="px-5 py-3">
                <p className="text-xs font-semibold">{n.title}</p>
                <p className="text-xs text-ink/70">{n.body}</p>
                <p className="mt-0.5 text-[11px] text-muted">{fmtRelative(n.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Templates({ templates, canEdit }: { templates: MessageTemplate[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<MessageTemplate> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const insert = (key: string) => setEditing((e) => (e ? { ...e, body: `${e.body ?? ""}{{${key}}}` } : e));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader
          title="Meldingsmaler"
          subtitle="Gjenbrukbare tekster for automasjoner og svar i innboksen"
          icon={<FileText className="h-4 w-4 text-fjord-500" />}
          action={
            canEdit && (
              <Button size="sm" onClick={() => setEditing({ name: "", body: "Hei {{guest.first_name}}!\n\n" })}>
                <Plus className="h-3.5 w-3.5" />
                Ny mal
              </Button>
            )
          }
        />
        {editing && (
          <div className="mx-5 mb-4 rounded-md bg-sand-50 p-4 ring-1 ring-sand-200">
            <input
              value={editing.name ?? ""}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="Navn på malen"
              className="h-9 w-full rounded-lg bg-white px-3 text-sm ring-1 ring-sand-300"
            />
            <textarea
              value={editing.body ?? ""}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
              rows={6}
              className="mt-2 w-full rounded-lg bg-white p-3 text-sm ring-1 ring-sand-300"
            />
            {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
            <div className="mt-2 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                Avbryt
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await saveTemplateAction({ id: editing.id, name: editing.name ?? "", body: editing.body ?? "", subject: editing.subject ?? null });
                    if (!r.ok) return setError(r.error);
                    setEditing(null);
                    setError(null);
                    router.refresh();
                  })
                }
              >
                Lagre mal
              </Button>
            </div>
          </div>
        )}
        <ul className="divide-y divide-sand-100">
          {templates.map((t) => (
            <li key={t.id} className="group px-5 py-3">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold">{t.name}</p>
                <div className="ml-auto flex gap-1 opacity-60 group-hover:opacity-100">
                  <button
                    aria-label="Kopier tekst"
                    className="cursor-pointer rounded p-1 hover:bg-sand-100"
                    onClick={() => {
                      navigator.clipboard?.writeText(t.body);
                      setCopied(t.id);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                  >
                    {copied === t.id ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  {canEdit && (
                    <>
                      <button aria-label="Rediger mal" className="cursor-pointer rounded p-1 hover:bg-sand-100" onClick={() => setEditing(t)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        aria-label="Slett mal"
                        className="cursor-pointer rounded p-1 hover:bg-rose-50 hover:text-rose-600"
                        onClick={() =>
                          start(async () => {
                            await deleteTemplateAction(t.id);
                            router.refresh();
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs text-muted">{t.body}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Variabler" subtitle={editing ? "Klikk for å sette inn i malen" : "Fylles inn automatisk for hver gjest"} />
        <div className="space-y-3 px-5 pb-5">
          {(["Gjest", "Booking", "Eiendom", "Vert"] as const).map((g) => (
            <div key={g}>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{g}</p>
              <div className="flex flex-wrap gap-1">
                {VARIABLES.filter((v) => v.group === g).map((v) => (
                  <button
                    key={v.key}
                    title={`{{${v.key}}} → ${v.example}`}
                    onClick={() => insert(v.key)}
                    disabled={!editing}
                    className="rounded-md bg-sand-100 px-1.5 py-0.5 text-[11px] text-ink/80 ring-1 ring-sand-200 enabled:cursor-pointer enabled:hover:bg-fjord-50"
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
