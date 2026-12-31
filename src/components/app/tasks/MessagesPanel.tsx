"use client";
/** Spørsmål fra vaskere, påminnelser og varsler om forsinkelse. Det som venter på utleier står øverst. */
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, CardHeader } from "@/components/app/ui";
import { useAppT } from "@/components/app/AppI18n";
import { aiLevelsText } from "@/i18n/messages/app/ai-levels";
import { stampLabel } from "@/lib/accounting/format";
import type { HostCleaningMessage } from "@/lib/staff/coordination";
import { answerCleanerAction, approveReminderAction, dismissCleaningMessageAction } from "@/app/(app)/app/oppgaver/actions";

export const needsHost = (m: Pick<HostCleaningMessage, "status">) => m.status === "waiting" || m.status === "suggested";

export function MessagesPanel({ messages, reload }: { messages: HostCleaningMessage[]; reload: () => Promise<void> }) {
  const t = aiLevelsText[useAppT().locale];
  const sorted = [...messages].sort((a, b) => Number(needsHost(b)) - Number(needsHost(a)) || b.createdAt.localeCompare(a.createdAt));
  return (
    <Card>
      <CardHeader title={t.messages.title} action={<Link href="/app/ai/niva" className="text-xs font-medium text-fjord-600 hover:underline">{t.link}</Link>} />
      {sorted.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted">{t.messages.empty}</p>
      ) : (
        <ul className="divide-y divide-sand-100 border-t border-sand-200">
          {sorted.map((m) => <Item key={m.id} m={m} reload={reload} />)}
        </ul>
      )}
    </Card>
  );
}

function Item({ m, reload }: { m: HostCleaningMessage; reload: () => Promise<void> }) {
  const t = aiLevelsText[useAppT().locale].messages;
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const open = needsHost(m);

  async function act(fn: () => Promise<{ ok: boolean }>) {
    setBusy(true);
    setFailed(false);
    const r = await fn().catch(() => ({ ok: false }));
    if (r.ok) await reload();
    else setFailed(true);
    setBusy(false);
  }

  return (
    <li className="space-y-2 px-5 py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Badge tone={m.kind === "delay" ? "red" : m.kind === "reminder" ? "amber" : "blue"}>{t.kinds[m.kind]}</Badge>
        <span className="font-medium text-ink">{m.propertyName}</span>
        {m.cleanerName && <span>{m.cleanerName}</span>}
        <span>{stampLabel(m.createdAt, true)}</span>
        <span className={open ? "ml-auto font-medium text-ink" : "ml-auto"}>{t.status[m.status]}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm">{m.text}</p>
      {m.original && <p className="text-xs text-muted">{t.original}: {m.original}</p>}
      {m.noEmail && <p className="text-xs text-muted">{t.noEmail}{m.cleanerPhone && <> <a href={`tel:${m.cleanerPhone.replace(/\s/g, "")}`} className="font-medium text-fjord-600">{m.cleanerPhone}</a></>}</p>}

      {m.reply && (
        <div className="rounded-xl bg-sand-50 px-3 py-2 text-sm ring-1 ring-sand-200">
          <p className="text-xs text-muted">{m.replyBy === "ai" ? t.byAi : t.byHost}</p>
          <p className="whitespace-pre-wrap">{m.replyHost ?? m.reply}</p>
          {m.replyHost && <p className="mt-1 text-xs text-muted">{m.reply}</p>}
        </div>
      )}

      {open && m.kind === "question" && (
        <div className="space-y-2">
          {m.suggestion && (
            <div className="rounded-xl bg-sand-50 px-3 py-2 text-sm ring-1 ring-sand-200">
              <p className="text-xs text-muted">{t.suggestion}</p>
              <p className="whitespace-pre-wrap">{m.suggestionHost ?? m.suggestion}</p>
              {m.suggestionHost && <p className="mt-1 text-xs text-muted">{m.suggestion}</p>}
              <Button size="sm" variant="primary" className="mt-2" disabled={busy} onClick={() => act(() => answerCleanerAction(m.id))}>{t.useSuggestion}</Button>
            </div>
          )}
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void act(() => answerCleanerAction(m.id, own));
            }}
          >
            <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={2000} placeholder={t.ownPlaceholder} aria-label={t.ownPlaceholder} title={t.ownHint} className="h-9 min-w-0 flex-1 rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300" />
            <Button type="submit" disabled={busy || !own.trim()}>{t.send}</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => act(() => dismissCleaningMessageAction(m.id))}>{t.dismiss}</Button>
          </form>
        </div>
      )}
      {open && m.kind !== "question" && (
        <div className="flex gap-2">
          {m.kind === "reminder" && m.status === "suggested" && <Button size="sm" variant="primary" disabled={busy} onClick={() => act(() => approveReminderAction(m.id))}>{t.remindNow}</Button>}
          <Button size="sm" disabled={busy} onClick={() => act(() => dismissCleaningMessageAction(m.id))}>{t.dismiss}</Button>
        </div>
      )}
      {failed && <p className="text-xs text-rose-700" role="alert">{t.failed}</p>}
    </li>
  );
}
