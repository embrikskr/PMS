"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Settings2, Trash2, X, Zap } from "lucide-react";
import { useAppT } from "@/components/app/AppI18n";
import { Button } from "@/components/app/ui";
import { inboxApiError, inboxText } from "@/i18n/messages/app/inbox";
import { QUICK_REPLY_VARIABLES, type QuickReply } from "@/lib/inbox/quick-replies";

type Loaded = { replies: QuickReply[]; canManage: boolean };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json);
  return json as T;
}

/** Feil fra API-et. Teksten velges i komponenten, på dashbordets språk. */
class ApiError extends Error {
  constructor(public body: { error?: unknown; code?: unknown } | null) {
    super(typeof body?.error === "string" ? body.error : "");
  }
}

/** Hurtigsvarene til organisasjonen, hentet fra /api/inbox/quick-replies. */
export function useQuickReplies() {
  const [state, setState] = useState<Loaded>({ replies: [], canManage: false });
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    try {
      setState(await api<Loaded>("/api/inbox/quick-replies"));
    } catch {
      /* viser tom liste */
    } finally {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { ...state, loaded, reload, setReplies: (replies: QuickReply[]) => setState((s) => ({ ...s, replies })) };
}

export function QuickReplyBar({
  replies,
  loaded,
  onInsert,
  onManage,
}: {
  replies: QuickReply[];
  loaded: boolean;
  onInsert: (r: QuickReply) => void;
  onManage: () => void;
}) {
  const { locale } = useAppT();
  const t = inboxText[locale].quick;
  return (
    <div className="mb-2 flex items-center gap-1.5 overflow-x-auto">
      {replies.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => onInsert(r)}
          title={r.body}
          className="flex shrink-0 items-center gap-1 rounded-full bg-sand-50 px-2.5 py-1 text-[11px] text-muted ring-1 ring-sand-200 hover:text-ink cursor-pointer"
        >
          <Zap className="h-3 w-3" />
          {r.title}
        </button>
      ))}
      {loaded && replies.length === 0 && <span className="shrink-0 text-[11px] text-muted">{t.none}</span>}
      <button
        type="button"
        onClick={onManage}
        className="ml-auto flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-fjord-600 hover:bg-fjord-50 cursor-pointer"
      >
        <Settings2 className="h-3 w-3" />
        {t.manage}
      </button>
    </div>
  );
}

type Draft = { id: string | null; title: string; body: string };

export function ManageQuickReplies({
  replies,
  canManage,
  onClose,
  onChange,
}: {
  replies: QuickReply[];
  canManage: boolean;
  onClose: () => void;
  onChange: (replies: QuickReply[]) => void;
}) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const { locale } = useAppT();
  const t = inboxText[locale].quick;

  async function guard(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(inboxApiError(locale, e instanceof ApiError ? e.body : null, t.genericError));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    guard(async () => {
      if (!editing) return;
      const payload = JSON.stringify({ title: editing.title, body: editing.body });
      if (editing.id) {
        const { reply } = await api<{ reply: QuickReply }>(`/api/inbox/quick-replies/${editing.id}`, { method: "PATCH", body: payload });
        onChange(replies.map((r) => (r.id === reply.id ? reply : r)));
      } else {
        const { reply } = await api<{ reply: QuickReply }>("/api/inbox/quick-replies", { method: "POST", body: payload });
        onChange([...replies, reply]);
      }
      setEditing(null);
    });

  const remove = (r: QuickReply) =>
    guard(async () => {
      if (!window.confirm(t.confirmDelete(r.title))) return;
      await api(`/api/inbox/quick-replies/${r.id}`, { method: "DELETE" });
      onChange(replies.filter((x) => x.id !== r.id));
    });

  const move = (index: number, dir: -1 | 1) =>
    guard(async () => {
      const next = [...replies];
      const j = index + dir;
      if (j < 0 || j >= next.length) return;
      [next[index], next[j]] = [next[j], next[index]];
      onChange(next);
      const res = await api<{ replies: QuickReply[] }>("/api/inbox/quick-replies", { method: "PUT", body: JSON.stringify({ order: next.map((r) => r.id) }) });
      onChange(res.replies);
    });

  function insertVariable(key: string) {
    if (!editing) return;
    const el = bodyRef.current;
    const token = `{{${key}}}`;
    const start = el?.selectionStart ?? editing.body.length;
    const end = el?.selectionEnd ?? editing.body.length;
    const body = editing.body.slice(0, start) + token + editing.body.slice(end);
    setEditing({ ...editing, body });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-fjord-950/30 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t.manage} onClick={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-3">
          <h2 className="font-display text-lg font-semibold text-fjord-900">{t.heading}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-sand-100" aria-label={t.close}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {!canManage && <p className="rounded-xl bg-sand-50 p-3 text-sm text-muted">{t.readOnly}</p>}
          {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}

          {editing ? (
            <div className="space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">{t.title}</span>
                <input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  maxLength={80}
                  className="h-9 w-full rounded-xl bg-sand-50 px-3 text-sm outline-none ring-1 ring-sand-200 focus:ring-fjord-300"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">{t.text}</span>
                <textarea
                  ref={bodyRef}
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  rows={6}
                  maxLength={4000}
                  className="w-full rounded-xl bg-sand-50 p-3 text-sm outline-none ring-1 ring-sand-200 focus:ring-fjord-300"
                />
              </label>
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted">{t.insertField}</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLY_VARIABLES.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariable(v.key)}
                      title={`{{${v.key}}}`}
                      className="rounded-lg bg-sand-50 px-2 py-1 text-xs ring-1 ring-sand-200 hover:bg-fjord-50 cursor-pointer"
                    >
                      {(t.vars as Record<string, string>)[v.key] ?? v.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {t.fieldsHelp}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)} disabled={busy}>{t.cancel}</Button>
                <Button size="sm" variant="primary" onClick={save} disabled={busy || !editing.title.trim() || !editing.body.trim()}>{t.save}</Button>
              </div>
            </div>
          ) : (
            <>
              {replies.length === 0 && <p className="py-6 text-center text-sm text-muted">{t.none}</p>}
              <ul className="space-y-2">
                {replies.map((r, i) => (
                  <li key={r.id} className="flex items-start gap-2 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{r.title}</p>
                      <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs text-muted">{r.body}</p>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button onClick={() => move(i, -1)} disabled={busy || i === 0} aria-label={t.moveUp} className="rounded-lg p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button onClick={() => move(i, 1)} disabled={busy || i === replies.length - 1} aria-label={t.moveDown} className="rounded-lg p-1.5 text-muted hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setEditing({ id: r.id, title: r.title, body: r.body })} disabled={busy} aria-label={t.edit} className="rounded-lg p-1.5 text-muted hover:bg-white"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => remove(r)} disabled={busy} aria-label={t.remove} className="rounded-lg p-1.5 text-rose-600 hover:bg-white"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {canManage && (
                <Button size="sm" onClick={() => setEditing({ id: null, title: "", body: "" })} disabled={busy}>
                  <Plus className="h-3.5 w-3.5" />{t.add}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
