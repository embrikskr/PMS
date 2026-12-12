"use client";
/**
 * Team og roller. Medlemmer og invitasjoner kommer fra datalaget, og alle endringer
 * går via server actions som selv sjekker at brukeren er eier eller administrator.
 */
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Mail, Plus, X } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { ActionError, ConfirmDialog, InlineError, InlineNotice, useSave } from "@/components/app/ActionFeedback";
import { useData } from "@/lib/app/store";
import type { OrgRoleId } from "@/lib/app/types";
import { INVITE_ROLES, isValidEmail, ROLE_LABEL, ROLE_ORDER, ROLE_TEXT } from "@/lib/data/team";
import { inviteMemberAction, removeMemberAction, resendInvitationAction, revokeInvitationAction, updateMemberRoleAction, type InviteResult } from "../../actions";

export interface InvitationRow {
  id: string;
  email: string;
  roleId: OrgRoleId;
  expiresAt: string;
  expired: boolean;
}

const dateText = (iso: string) => new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long" });

function sentText(r: InviteResult, email: string) {
  if (r.emailSent && !r.demo) return `Invitasjonen er sendt til ${email}.`;
  if (r.demo) return `Invitasjonen er laget. E-post er ikke satt opp her, så ingen e-post ble sendt. Del lenken selv: ${r.link}`;
  return `Invitasjonen er laget, men e-posten kunne ikke sendes. Del lenken selv: ${r.link}`;
}

export function TeamView({ selfId, canManage, invitations }: { selfId: string; canManage: boolean; invitations: InvitationRow[] }) {
  const { team, user } = useData();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [remove, setRemove] = useState<{ id: string; name: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const action = useSave();
  const removal = useSave();
  const isOwner = user.role === "owner";
  const owners = team.filter((m) => m.roleId === "owner").length;

  async function act(id: string, fn: () => Promise<unknown>) {
    setNotice(null);
    setBusyId(id);
    await fn();
    setBusyId(null);
  }

  return (
    <div>
      <Link href="/app/innstillinger" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Innstillinger</Link>
      <PageHeader title="Team og roller" actions={canManage ? <Button variant="primary" onClick={() => { setNotice(null); setOpen(true); }}><Plus className="h-4 w-4" />Inviter</Button> : undefined} />

      {!canManage && <InlineNotice className="mb-4">Bare eier og administrator kan invitere, endre roller og fjerne teammedlemmer.</InlineNotice>}
      {notice && <InlineNotice className="mb-4 break-words">{notice}</InlineNotice>}
      <ActionError state={action} className="mb-4" />

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Teammedlemmer" subtitle={`${team.length} ${team.length === 1 ? "person" : "personer"}`} />
            <ul className="divide-y divide-sand-100 border-t border-sand-200">
              {team.map((m) => {
                const self = m.id === selfId;
                const role = m.roleId ?? "staff";
                // Eierrollen kan bare gis og tas av en eier, og siste eier kan ikke endres.
                const locked = !canManage || (role === "owner" && (!isOwner || owners <= 1));
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                    <Avatar name={m.name} color={m.avatar} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{m.name}{self && <span className="text-muted"> (deg)</span>}</p>
                      <p className="truncate text-xs text-muted">{[m.email, m.phone].filter(Boolean).join(" · ")}</p>
                    </div>
                    {locked ? (
                      <Badge tone={role === "owner" ? "fjord" : "neutral"}>{ROLE_LABEL[role]}</Badge>
                    ) : (
                      <select
                        value={role}
                        disabled={busyId === m.id}
                        onChange={(e) => {
                          const next = e.target.value as OrgRoleId;
                          void act(m.id, () => action.run(() => updateMemberRoleAction(m.id, next)));
                        }}
                        className="h-8 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none disabled:bg-sand-50"
                        aria-label={`Rolle for ${m.name}`}
                      >
                        {ROLE_ORDER.filter((r) => r !== "owner" || isOwner).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </select>
                    )}
                    {canManage && !(role === "owner" && (!isOwner || owners <= 1)) && (
                      <button onClick={() => { removal.reset(); setRemove({ id: m.id, name: m.name }); }} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-rose-600" aria-label={`Fjern ${m.name}`}>
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          {canManage && (
            <Card>
              <CardHeader title="Ventende invitasjoner" />
              {invitations.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-muted">Ingen ventende invitasjoner.</p>
              ) : (
                <ul className="divide-y divide-sand-100 border-t border-sand-200">
                  {invitations.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                      <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-sand-100 text-muted"><Mail className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{i.email}</p>
                        <p className="text-xs text-muted">{ROLE_LABEL[i.roleId]} · {i.expired ? "Utløpt" : `Gjelder til ${dateText(i.expiresAt)}`}</p>
                      </div>
                      {i.expired && <Badge tone="amber">Utløpt</Badge>}
                      <Button size="sm" disabled={busyId === i.id} onClick={() => act(i.id, async () => { const r = await action.run(() => resendInvitationAction(i.id)); if (r) setNotice(sentText(r, i.email)); })}>
                        {busyId === i.id ? "Sender …" : "Send på nytt"}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busyId === i.id} onClick={() => act(i.id, async () => { if (await action.run(() => revokeInvitationAction(i.id))) setNotice(`Invitasjonen til ${i.email} er trukket tilbake.`); })}>
                        Trekk tilbake
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <Card>
          <CardHeader title="Hva rollene ser" />
          <dl className="space-y-3 px-5 pb-5 text-sm">
            {ROLE_ORDER.map((r) => (
              <div key={r}>
                <dt className="font-medium">{ROLE_LABEL[r]}</dt>
                <dd className="text-muted">{ROLE_TEXT[r]}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-sand-200 px-5 py-3 text-xs text-muted">Eiere av utleieobjekter du forvalter for andre, legges inn under <Link href="/app/eiere" className="text-fjord-600 hover:underline">Eiere</Link>.</p>
        </Card>
      </div>

      {open && <InviteDialog onClose={() => setOpen(false)} onDone={(text) => { setOpen(false); setNotice(text); }} />}
      {remove && (
        <ConfirmDialog
          title={remove.id === selfId ? "Forlate teamet?" : `Fjerne ${remove.name}?`}
          text={remove.id === selfId ? "Du mister tilgangen til denne organisasjonen." : `${remove.name} mister tilgangen til dashbordet med en gang.`}
          confirmLabel={remove.id === selfId ? "Forlat" : "Fjern"}
          busy={removal.status === "saving"}
          error={removal.error}
          onCancel={() => setRemove(null)}
          onConfirm={async () => {
            const target = remove;
            if (await removal.run(() => removeMemberAction(target.id))) {
              setRemove(null);
              if (target.id === selfId) window.location.href = "/app";
              else setNotice(`${target.name} er fjernet fra teamet.`);
            }
          }}
        />
      )}
    </div>
  );
}

function InviteDialog({ onClose, onDone }: { onClose: () => void; onDone: (text: string) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRoleId>("staff");
  const [localError, setLocalError] = useState<string | null>(null);
  const save = useSave();
  return (
    <>
      <div className="fixed inset-0 z-[60] bg-fjord-950/40" onClick={onClose} />
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Inviter til teamet"
        onSubmit={async (e) => {
          e.preventDefault();
          setLocalError(null);
          if (!isValidEmail(email)) return setLocalError("Skriv inn en gyldig e-postadresse.");
          const r = await save.run(() => inviteMemberAction(email, role));
          if (r) onDone(sentText(r, email.trim().toLowerCase()));
        }}
        className="fixed left-1/2 top-16 z-[70] max-h-[85vh] w-[min(92vw,440px)] -translate-x-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <p className="font-display text-lg font-semibold">Inviter til teamet</p>
        <label className="mt-4 block text-sm font-medium">E-post
          <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-9 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
        </label>
        <p className="mt-4 text-sm font-medium">Rolle</p>
        <div className="mt-1 space-y-1.5">
          {INVITE_ROLES.map((r) => (
            <label key={r} className="flex cursor-pointer items-start gap-2 rounded-xl p-2 ring-1 ring-sand-200 has-[:checked]:bg-fjord-50 has-[:checked]:ring-fjord-300">
              <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} className="mt-1" />
              <span><span className="block text-sm font-medium">{ROLE_LABEL[r]}</span><span className="block text-xs text-muted">{ROLE_TEXT[r]}</span></span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Personen får en e-post med lenke som gjelder i 7 dager. Skal noen bli eier, endrer du rollen etter at de har blitt med.</p>
        {localError && <InlineError className="mt-3">{localError}</InlineError>}
        <ActionError state={save} className="mt-3" />
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Avbryt</Button>
          <Button type="submit" variant="primary" disabled={save.status === "saving"}><Mail className="h-4 w-4" />{save.status === "saving" ? "Sender …" : "Send invitasjon"}</Button>
        </div>
      </form>
    </>
  );
}
