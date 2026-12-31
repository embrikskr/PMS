"use client";
/** API og webhooks: nøkler og varsler til kundens egne systemer. Hemmeligheter vises bare rett etter at de er laget. */
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, KeyRound, Plus, Webhook } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { ActionError, ConfirmDialog, InlineError, InlineNotice, SaveButton, useSave } from "@/components/app/ActionFeedback";
import { useAppT } from "@/components/app/AppI18n";
import { apiText } from "@/i18n/messages/app/api";
import type { Locale } from "@/i18n/config";
import { createApiKeyAction, createWebhookAction, deleteWebhookAction, revokeApiKeyAction, setWebhookEnabledAction, testWebhookAction } from "./actions";

const RESOURCES = ["properties", "calendar", "bookings", "guests", "tasks"] as const;
type Resource = (typeof RESOURCES)[number];
type Access = "none" | "read" | "write";

export interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  access: Record<Resource, Access>;
  createdAt: string;
  lastUsedAt: string | null;
}
export interface HookRow {
  id: string;
  url: string;
  resources: Resource[];
  enabled: boolean;
  stopped: boolean;
  failures: number;
  lastDeliveryAt: string | null;
}

const field = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400";
const useT = () => {
  const { locale } = useAppT();
  return { t: apiText[locale], locale };
};
/** Fast tidssone, så server og nettleser skriver det samme. */
const day = (iso: string, locale: Locale) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Oslo" }).format(new Date(iso));

export function ApiView({ state, keys, hooks }: { state: "live" | "demo" | "forbidden"; keys: KeyRow[]; hooks: HookRow[] }) {
  const { t } = useT();
  return (
    <div className="max-w-4xl">
      <Link href="/app/innstillinger" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />{t.back}</Link>
      <PageHeader
        title={t.title}
        translated
        actions={<Link href="/utviklere" target="_blank" className="inline-flex items-center gap-1.5 text-sm font-medium text-fjord-700 hover:underline">{t.docs}<ExternalLink className="h-3.5 w-3.5" /></Link>}
      />
      {state === "forbidden" ? (
        <InlineNotice>{t.adminOnly}</InlineNotice>
      ) : (
        <div className="space-y-6">
          {state === "demo" && <InlineNotice>{t.demo}</InlineNotice>}
          <Keys keys={keys} locked={state === "demo"} />
          <Hooks hooks={hooks} locked={state === "demo"} />
        </div>
      )}
    </div>
  );
}

/** Vises én gang, rett etter at nøkkelen eller hemmeligheten er laget. */
function Secret({ title, text, value, onDone }: { title: string; text: string; value: string; onDone: () => void }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="mx-5 mb-5 rounded-xl bg-fjord-50 p-4 ring-1 ring-fjord-200" role="status">
      <p className="text-sm font-semibold text-fjord-900">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 basis-64 overflow-x-auto rounded-lg bg-white px-3 py-2 font-mono text-xs whitespace-nowrap ring-1 ring-sand-300 select-all">{value}</code>
        <Button onClick={() => void navigator.clipboard.writeText(value).then(() => setCopied(true), () => undefined)}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? t.copied : t.copy}
        </Button>
        <Button variant="primary" onClick={onDone}>{t.done}</Button>
      </div>
    </div>
  );
}

// ---------- Nøkler ----------

const START: Record<Resource, Access> = { properties: "read", calendar: "read", bookings: "read", guests: "none", tasks: "read" };

function Keys({ keys, locked }: { keys: KeyRow[]; locked: boolean }) {
  const { t, locale } = useT();
  const k = t.keys;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [access, setAccess] = useState(START);
  const [created, setCreated] = useState<string | null>(null);
  const [remove, setRemove] = useState<KeyRow | null>(null);
  const save = useSave();
  const removal = useSave();

  return (
    <Card>
      <CardHeader title={k.title} icon={<KeyRound className="h-4 w-4 text-fjord-600" />} action={!open && !locked ? <Button size="sm" variant="primary" onClick={() => { save.reset(); setCreated(null); setOpen(true); }}><Plus className="h-3.5 w-3.5" />{k.create}</Button> : undefined} />
      {created && <Secret title={k.newTitle} text={k.newText} value={created} onDone={() => setCreated(null)} />}
      {open && (
        <form
          className="mx-5 mb-5 space-y-4 rounded-xl p-4 ring-1 ring-sand-200"
          onSubmit={async (e) => {
            e.preventDefault();
            const scopes = RESOURCES.filter((r) => access[r] !== "none").map((r) => `${r}:${access[r]}`);
            const r = await save.run(() => createApiKeyAction(name, scopes));
            if (!r) return;
            setCreated(r.key);
            setOpen(false);
            setName("");
            setAccess(START);
          }}
        >
          <label className="block">
            <span className="text-xs font-medium text-muted">{k.name}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={k.namePlaceholder} maxLength={80} required autoFocus className={field} />
          </label>
          <fieldset>
            <legend className="text-xs font-medium text-muted">{k.accessTitle}</legend>
            <div className="mt-1 divide-y divide-sand-100">
              {RESOURCES.map((r) => (
                <label key={r} className="flex items-center justify-between gap-3 py-2 text-sm">
                  {t.resources[r]}
                  <select value={access[r]} onChange={(e) => setAccess({ ...access, [r]: e.target.value as Access })} className="h-8 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none">
                    {(["none", "read", "write"] as const).map((a) => <option key={a} value={a}>{t.access[a]}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <ActionError state={save} />
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setOpen(false)}>{k.cancel}</Button>
            <SaveButton type="submit" state={save} dirty>{k.save}</SaveButton>
          </div>
        </form>
      )}
      {keys.length === 0 ? (
        !open && !created && <p className="px-5 pb-5 text-sm text-muted">{k.empty}</p>
      ) : (
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {keys.map((x) => (
            <li key={x.id} className="flex flex-wrap items-start gap-3 px-5 py-4 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{x.name} <code className="ml-1 font-mono text-xs font-normal text-muted">{x.prefix}…</code></p>
                <p className="mt-0.5 text-xs text-muted">{k.created(day(x.createdAt, locale))}, {x.lastUsedAt ? k.lastUsed(day(x.lastUsedAt, locale)) : k.neverUsed}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {RESOURCES.filter((r) => x.access[r] !== "none").map((r) => <Badge key={r} tone={x.access[r] === "write" ? "fjord" : "neutral"}>{t.resources[r]}: {t.access[x.access[r]].toLowerCase()}</Badge>)}
                </div>
              </div>
              {!locked && <Button size="sm" variant="ghost" onClick={() => { removal.reset(); setRemove(x); }}>{k.revoke}</Button>}
            </li>
          ))}
        </ul>
      )}
      {remove && (
        <ConfirmDialog title={k.revokeTitle(remove.name)} text={k.revokeText} confirmLabel={k.revoke} busy={removal.status === "saving"} error={removal.error} onCancel={() => setRemove(null)}
          onConfirm={async () => { if (await removal.run(() => revokeApiKeyAction(remove.id))) setRemove(null); }} />
      )}
    </Card>
  );
}

// ---------- Webhooks ----------

function Hooks({ hooks, locked }: { hooks: HookRow[]; locked: boolean }) {
  const { t, locale } = useT();
  const h = t.hooks;
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [chosen, setChosen] = useState<Resource[]>([...RESOURCES]);
  const [secret, setSecret] = useState<string | null>(null);
  const [remove, setRemove] = useState<HookRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [test, setTest] = useState<{ id: string; ok: boolean; reason: string } | null>(null);
  const save = useSave();
  const row = useSave();
  const removal = useSave();
  const act = async (id: string, fn: () => Promise<unknown>) => {
    setTest(null);
    setBusy(id);
    await fn();
    setBusy(null);
  };

  return (
    <Card>
      <CardHeader title={h.title} icon={<Webhook className="h-4 w-4 text-fjord-600" />} action={!open && !locked ? <Button size="sm" variant="primary" onClick={() => { save.reset(); setSecret(null); setOpen(true); }}><Plus className="h-3.5 w-3.5" />{h.create}</Button> : undefined} />
      {secret && <Secret title={h.secretTitle} text={h.secretText} value={secret} onDone={() => setSecret(null)} />}
      {open && (
        <form
          className="mx-5 mb-5 space-y-4 rounded-xl p-4 ring-1 ring-sand-200"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await save.run(() => createWebhookAction(url, chosen));
            if (!r) return;
            setSecret(r.secret);
            setOpen(false);
            setUrl("");
          }}
        >
          <label className="block">
            <span className="text-xs font-medium text-muted">{h.url}</span>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" type="url" maxLength={500} required autoFocus className={field} />
          </label>
          <fieldset>
            <legend className="text-xs font-medium text-muted">{h.events}</legend>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {RESOURCES.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={chosen.includes(r)} onChange={(e) => setChosen(e.target.checked ? [...chosen, r] : chosen.filter((x) => x !== r))} className="h-4 w-4 accent-fjord-700" />
                  {t.resources[r]}
                </label>
              ))}
            </div>
          </fieldset>
          <ActionError state={save} />
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setOpen(false)}>{t.keys.cancel}</Button>
            <SaveButton type="submit" state={save} dirty>{h.save}</SaveButton>
          </div>
        </form>
      )}
      <ActionError state={row} className="mx-5 mb-4" />
      {hooks.length === 0 ? (
        !open && !secret && <p className="px-5 pb-5 text-sm text-muted">{h.empty}</p>
      ) : (
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {hooks.map((x) => (
            <li key={x.id} className="px-5 py-4 text-sm">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-medium break-all">{x.url}</p>
                  <p className="mt-0.5 text-xs text-muted">{x.resources.map((r) => t.resources[r]).join(", ")}</p>
                  <p className="mt-0.5 text-xs text-muted">{x.lastDeliveryAt ? h.lastDelivery(day(x.lastDeliveryAt, locale)) : h.neverDelivered}</p>
                </div>
                <Badge tone={x.stopped ? "red" : x.enabled ? (x.failures ? "amber" : "green") : "neutral"}>{x.stopped ? h.stopped : x.enabled ? (x.failures ? h.failing(x.failures) : h.on) : h.off}</Badge>
                {!locked && (
                  <div className="flex gap-1">
                    <Button size="sm" disabled={busy === x.id} onClick={() => act(x.id, async () => { const r = await row.run(() => testWebhookAction(x.id), { refresh: false }); if (r) setTest({ id: x.id, ok: r.delivered, reason: r.reason ?? "" }); })}>{h.test}</Button>
                    <Button size="sm" variant="ghost" disabled={busy === x.id} onClick={() => act(x.id, () => row.run(() => setWebhookEnabledAction(x.id, !x.enabled)))}>{x.enabled ? h.turnOff : h.turnOn}</Button>
                    <Button size="sm" variant="ghost" onClick={() => { removal.reset(); setRemove(x); }}>{h.remove}</Button>
                  </div>
                )}
              </div>
              {test?.id === x.id && (test.ok ? <InlineNotice className="mt-3">{h.testOk}</InlineNotice> : <InlineError className="mt-3">{h.testFailed(test.reason)}</InlineError>)}
            </li>
          ))}
        </ul>
      )}
      {remove && (
        <ConfirmDialog title={h.removeTitle} text={h.removeText} confirmLabel={h.remove} busy={removal.status === "saving"} error={removal.error} onCancel={() => setRemove(null)}
          onConfirm={async () => { if (await removal.run(() => deleteWebhookAction(remove.id))) setRemove(null); }} />
      )}
    </Card>
  );
}
