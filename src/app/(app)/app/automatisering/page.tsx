"use client";
import { useState } from "react";
import { ArrowRight, Bot, Clock, Mail, MessageSquare, Plus, Sparkles, KeyRound, Star, ClipboardCheck, CreditCard, Zap, Smartphone } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader, Toggle } from "@/components/app/ui";

const flows = [
  { name: "Bookingbekreftelse", trigger: "Ny booking", when: "Umiddelbart", action: "Send melding på gjestens språk", icon: <MessageSquare className="h-4 w-4" />, runs: 412, on: true },
  { name: "Dørkode og gjesteguide", trigger: "3 dager før innsjekk", when: "kl 12:00", action: "Generer kode i smartlås + send guide", icon: <KeyRound className="h-4 w-4" />, runs: 388, on: true },
  { name: "Velkommen i dag", trigger: "Innsjekkdag", when: "kl 09:00", action: "SMS med vær, parkering og Wi-Fi", icon: <Smartphone className="h-4 w-4" />, runs: 375, on: true },
  { name: "Utvask", trigger: "Utsjekk registrert", when: "Umiddelbart", action: "Opprett vaskeoppgave til renholder", icon: <ClipboardCheck className="h-4 w-4" />, runs: 366, on: true },
  { name: "Tilbud om sen utsjekk", trigger: "Dagen før utsjekk", when: "kl 18:00 (hvis ledig)", action: "Tilby sen utsjekk for 400 kr", icon: <CreditCard className="h-4 w-4" />, runs: 141, on: true },
  { name: "Be om anmeldelse", trigger: "1 dag etter utsjekk", when: "kl 11:00", action: "Send takk + lenke til anmeldelse", icon: <Star className="h-4 w-4" />, runs: 352, on: true },
  { name: "Betalingspåminnelse", trigger: "Restbeløp ubetalt", when: "14 dager før innsjekk", action: "Send Vipps-forespørsel", icon: <CreditCard className="h-4 w-4" />, runs: 37, on: false },
  { name: "Gjenkjøp", trigger: "6 måneder etter opphold", when: "kl 10:00", action: "E-post med 10 % rabattkode", icon: <Mail className="h-4 w-4" />, runs: 58, on: false },
];

export default function AutomationPage() {
  const [state, setState] = useState(flows.map((f) => f.on));
  const [level, setLevel] = useState<"utkast" | "enkle" | "alt">("enkle");
  return (
    <div>
      <PageHeader title="Automatisering" subtitle="La Fjordly ta seg av rutinene, fra første melding til anmeldelse." actions={<Button variant="primary"><Plus className="h-4 w-4" />Ny automatisering</Button>} />

      <Card className="mb-6 overflow-hidden border-violet-200">
        <div className="grid gap-6 bg-[linear-gradient(120deg,#f3f0ff,#eef6f5)] p-6 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="flex items-center gap-2 font-display text-xl font-semibold text-fjord-900"><Bot className="h-5 w-5 text-nordlys" />AI-autopilot for gjestemeldinger</p>
            <p className="mt-1 max-w-2xl text-sm text-ink/75">AI-en leser hver melding, slår opp i bookingen, gjesteguiden og husreglene, og svarer på gjestens språk. Du bestemmer hvor mye den får gjøre selv.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {([
                ["utkast", "Bare utkast", "Du godkjenner alt"],
                ["enkle", "Svar på enkle spørsmål", "Wi-Fi, parkering, innsjekk osv."],
                ["alt", "Full autopilot", "Varsler deg bare ved problemer"],
              ] as const).map(([id, t, s]) => (
                <button key={id} onClick={() => setLevel(id)} className={`rounded-xl p-3 text-left ring-1 cursor-pointer ${level === id ? "bg-white ring-nordlys shadow-sm" : "bg-white/50 ring-sand-200 hover:bg-white"}`}>
                  <p className="text-sm font-semibold">{t}</p>
                  <p className="text-xs text-muted">{s}</p>
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 self-center text-center">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-sand-200"><p className="text-2xl font-semibold">212</p><p className="text-xs text-muted">svar denne mnd</p></div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-sand-200"><p className="text-2xl font-semibold">3 min</p><p className="text-xs text-muted">snitt svartid</p></div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Arbeidsflyter" subtitle={`${state.filter(Boolean).length} av ${flows.length} aktive`} />
        <ul className="divide-y divide-sand-100">
          {flows.map((f, i) => (
            <li key={f.name} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fjord-50 text-fjord-600">{f.icon}</span>
              <div className="min-w-[180px] flex-1">
                <p className="text-sm font-semibold">{f.name}</p>
                <p className="text-xs text-muted">{f.runs} kjøringer · sist i dag</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge tone="blue"><Zap className="h-3 w-3" />{f.trigger}</Badge>
                <ArrowRight className="h-3.5 w-3.5 text-muted" />
                <Badge><Clock className="h-3 w-3" />{f.when}</Badge>
                <ArrowRight className="h-3.5 w-3.5 text-muted" />
                <Badge tone="fjord">{f.action}</Badge>
              </div>
              <Toggle on={state[i]} onChange={(v) => setState((s) => s.map((x, j) => (j === i ? v : x)))} label={f.name} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6 p-5">
        <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-nordlys" />Lag automatisering med vanlige ord</p>
        <div className="mt-3 flex gap-2">
          <input placeholder="F.eks. «Send påminnelse om å fyre i peisen hvis det er under −10 grader på hytta»" className="h-10 flex-1 rounded-xl px-3 text-sm ring-1 ring-sand-300" />
          <Button variant="ai">Lag</Button>
        </div>
      </Card>
    </div>
  );
}
