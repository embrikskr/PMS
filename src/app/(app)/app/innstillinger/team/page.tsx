"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, Mail, Minus, Plus, X } from "lucide-react";
import { Avatar, Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { useData } from "@/lib/app/store";

type Role = "Eier" | "Administrator" | "Driftsleder" | "Ansatt" | "Renholder";
const ROLES: { id: Role; text: string }[] = [
  { id: "Eier", text: "Alt, også abonnement og sletting av kontoen" },
  { id: "Administrator", text: "Alt unntatt abonnement" },
  { id: "Driftsleder", text: "Bookinger, gjester, oppgaver og priser" },
  { id: "Ansatt", text: "Bookinger, innboks og oppgaver, ikke økonomi" },
  { id: "Renholder", text: "Bare egne oppgaver, via renholder-appen" },
];
const PERMS: { label: string; roles: Role[] }[] = [
  { label: "Se og endre bookinger", roles: ["Eier", "Administrator", "Driftsleder", "Ansatt"] },
  { label: "Svare gjester i innboksen", roles: ["Eier", "Administrator", "Driftsleder", "Ansatt"] },
  { label: "Endre priser og regler", roles: ["Eier", "Administrator", "Driftsleder"] },
  { label: "Se økonomi og eieroppgjør", roles: ["Eier", "Administrator"] },
  { label: "Se dørkoder", roles: ["Eier", "Administrator", "Driftsleder", "Renholder"] },
  { label: "Egne vaskeoppgaver", roles: ["Eier", "Administrator", "Driftsleder", "Ansatt", "Renholder"] },
  { label: "Invitere og fjerne brukere", roles: ["Eier", "Administrator"] },
  { label: "Abonnement og betaling", roles: ["Eier"] },
];

const toRole = (r: string): Role => (/renhold|vask/i.test(r) ? "Renholder" : /eier|daglig/i.test(r) ? "Eier" : /admin/i.test(r) ? "Administrator" : /leder|drift/i.test(r) ? "Driftsleder" : "Ansatt");

export default function TeamPage() {
  const { team, properties, user } = useData();
  const [members, setMembers] = useState(() => {
    const first = (n: string) => n.split(" ")[0].toLowerCase();
    const self = team.find((t) => user.name && first(t.name) === first(user.name));
    return [
      { id: "me", name: user.name || "Deg", role: "Eier" as Role, avatar: self?.avatar ?? "#0f3d3e", contact: user.email || self?.phone || "", properties: "Alle" },
      ...team.filter((t) => t !== self).map((t) => ({ id: t.id, name: t.name, role: toRole(t.role), avatar: t.avatar, contact: t.phone, properties: "Alle" })),
    ];
  });
  const [invites, setInvites] = useState<{ email: string; role: Role }[]>([]);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("Ansatt");
  const [access, setAccess] = useState<string[]>([]);

  return (
    <div>
      <Link href="/app/innstillinger" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Innstillinger</Link>
      <PageHeader
        title="Team og roller"
        subtitle="Gi renholdere, vaktmestere og kolleger akkurat den tilgangen de trenger."
        actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Inviter</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader title="Brukere" subtitle={`${members.length} aktive${invites.length ? ` · ${invites.length} invitert` : ""}`} />
          <ul className="divide-y divide-sand-100 border-t border-sand-200">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <Avatar name={m.name} color={m.avatar} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.name}{m.id === "me" && <span className="text-muted"> (deg)</span>}</p>
                  <p className="text-xs text-muted">{m.contact} · {m.properties === "Alle" ? "Alle eiendommer" : m.properties}</p>
                </div>
                <select
                  value={m.role}
                  disabled={m.id === "me"}
                  onChange={(e) => setMembers(members.map((x) => (x.id === m.id ? { ...x, role: e.target.value as Role } : x)))}
                  className="h-8 rounded-lg bg-white px-2 text-sm ring-1 ring-sand-300 outline-none disabled:bg-sand-50"
                  aria-label={`Rolle for ${m.name}`}
                >
                  {ROLES.map((r) => <option key={r.id}>{r.id}</option>)}
                </select>
                {m.id !== "me" && (
                  <button onClick={() => setMembers(members.filter((x) => x.id !== m.id))} className="rounded-lg p-1.5 text-muted hover:bg-sand-100 hover:text-rose-600 cursor-pointer" aria-label={`Fjern ${m.name}`}>
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
            {invites.map((i) => (
              <li key={i.email} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-sand-100 text-muted"><Mail className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="font-medium">{i.email}</p><p className="text-xs text-muted">{i.role}</p></div>
                <Badge tone="amber">Invitert</Badge>
                <button onClick={() => setInvites(invites.filter((x) => x.email !== i.email))} className="rounded-lg p-1.5 text-muted hover:bg-sand-100 cursor-pointer" aria-label={`Trekk tilbake invitasjon til ${i.email}`}><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Hva rollene kan gjøre" />
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted">
                  <th />
                  {ROLES.map((r) => <th key={r.id} className="px-1 pb-2 font-medium" title={r.text}>{r.id}</th>)}
                </tr>
              </thead>
              <tbody>
                {PERMS.map((p) => (
                  <tr key={p.label} className="border-t border-sand-100">
                    <td className="py-2 pr-2">{p.label}</td>
                    {ROLES.map((r) => (
                      <td key={r.id} className="text-center">
                        {p.roles.includes(r.id) ? <Check className="mx-auto h-3.5 w-3.5 text-emerald-600" /> : <Minus className="mx-auto h-3.5 w-3.5 text-sand-300" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Eiere av utleieobjekter får egen innlogging i eierportalen under <Link href="/app/eiere" className="text-fjord-600 hover:underline">Eiere</Link>, og ser bare sine egne tall.</p>
          </div>
        </Card>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-[60] bg-fjord-950/40" onClick={() => setOpen(false)} />
          <form
            role="dialog"
            aria-label="Inviter bruker"
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\S+@\S+\.\S+$/.test(email)) return;
              setInvites([...invites, { email, role }]);
              setEmail("");
              setAccess([]);
              setOpen(false);
            }}
            className="fixed left-1/2 top-24 z-[70] w-[min(92vw,440px)] -translate-x-1/2 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <p className="font-display text-lg font-semibold">Inviter til teamet</p>
            <label className="mt-4 block text-sm font-medium">E-post
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 h-9 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400" />
            </label>
            <p className="mt-4 text-sm font-medium">Rolle</p>
            <div className="mt-1 space-y-1.5">
              {ROLES.filter((r) => r.id !== "Eier").map((r) => (
                <label key={r.id} className="flex cursor-pointer items-start gap-2 rounded-xl p-2 ring-1 ring-sand-200 has-[:checked]:bg-fjord-50 has-[:checked]:ring-fjord-300">
                  <input type="radio" name="role" checked={role === r.id} onChange={() => setRole(r.id)} className="mt-1" />
                  <span><span className="block text-sm font-medium">{r.id}</span><span className="block text-xs text-muted">{r.text}</span></span>
                </label>
              ))}
            </div>
            <p className="mt-4 text-sm font-medium">Tilgang til eiendommer</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {properties.map((p) => (
                <button type="button" key={p.id} onClick={() => setAccess(access.includes(p.id) ? access.filter((x) => x !== p.id) : [...access, p.id])} className="cursor-pointer">
                  <Badge tone={access.includes(p.id) ? "fjord" : "neutral"}>{p.nickname}</Badge>
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">{access.length ? `${access.length} valgt` : "Ingen valgt betyr alle eiendommer"}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
              <Button type="submit" variant="primary"><Mail className="h-4 w-4" />Send invitasjon</Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
