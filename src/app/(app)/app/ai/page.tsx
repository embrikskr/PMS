"use client";
import { BarChart3, MessageSquare, PenLine, Sparkles, TrendingUp, Workflow, Languages, Star } from "lucide-react";
import { Card, PageHeader } from "@/components/app/ui";
import { AiThread } from "@/components/app/AiDrawer";

const skills = [
  { i: <MessageSquare className="h-4 w-4" />, t: "Svarer gjester", s: "På 40+ språk, med fakta fra bookingen og gjesteguiden" },
  { i: <TrendingUp className="h-4 w-4" />, t: "Setter priser", s: "Daglig, ut fra etterspørsel, arrangementer og konkurrenter" },
  { i: <PenLine className="h-4 w-4" />, t: "Skriver annonser", s: "Tilpasset Airbnb, Booking.com og din egen side" },
  { i: <Star className="h-4 w-4" />, t: "Svarer på anmeldelser", s: "Personlig, og fanger opp klager du bør følge opp" },
  { i: <BarChart3 className="h-4 w-4" />, t: "Analyserer tall", s: "Spør om inntekter, belegg og trender i vanlig språk" },
  { i: <Workflow className="h-4 w-4" />, t: "Gjør ting for deg", s: "Oppretter oppgaver, endrer priser og sender meldinger" },
  { i: <Languages className="h-4 w-4" />, t: "Oversetter", s: "Alle meldinger vises på norsk, svar sendes på gjestens språk" },
];

export default function AiPage() {
  return (
    <div>
      <PageHeader title="Fjordly AI" subtitle="Din digitale driftsassistent. Den kjenner hver booking, hver gjest og hver krone i porteføljen din." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="h-[calc(100vh-14rem)] min-h-[520px] overflow-hidden bg-sand-50">
          <AiThread />
        </Card>
        <div className="space-y-3">
          <div className="rounded-2xl bg-[linear-gradient(135deg,#7c5cff,#4a82cd)] p-5 text-white shadow-lg shadow-violet-500/20">
            <Sparkles className="h-6 w-6" />
            <p className="mt-3 font-display text-lg font-semibold">14 timer spart denne måneden</p>
            <p className="mt-1 text-sm text-white/80">212 gjestesvar, 38 prisjusteringer og 9 anmeldelsessvar.</p>
          </div>
          {skills.map((s) => (
            <Card key={s.t} className="flex items-start gap-3 p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-nordlys">{s.i}</span>
              <div><p className="text-sm font-semibold">{s.t}</p><p className="text-xs text-muted">{s.s}</p></div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
