"use client";
import Link from "next/link";
import { CreditCard, ExternalLink, Globe, LayoutTemplate } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo } from "@/components/app/ui";
import { kr } from "@/lib/app/format";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { SITES_DOMAIN, readWebsiteSettings } from "@/lib/site/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Oversikt over direktebooking. Alt som kan endres (utseende, tekst, enheter, domene, publisering)
 * ligger i nettsidebyggeren; denne siden viser bare status og lenker dit. Ingen egne innstillinger her.
 */
export default function DirectBookingPage() {
  const { properties, org } = useData();
  const ws = readWebsiteSettings(org.settings, org, properties[0]?.images[0] ?? "", { demoPublished: !isSupabaseConfigured });
  const live = ws.published;
  const site = live ?? ws.draft;
  const active = properties.filter((p) => p.status === "aktiv");
  const shown = site.units ? site.units.map((id) => active.find((p) => p.id === id)).filter((p): p is (typeof active)[number] => !!p) : active;
  const pending = !!live && JSON.stringify(live) !== JSON.stringify(ws.draft);

  return (
    <div>
      <PageHeader
        title="Direktebooking"
        actions={
          <>
            <a href={`/s/${org.slug}`} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />{live ? "Åpne siden" : "Forhåndsvis"}</Button></a>
            <Link href="/app/nettside"><Button variant="primary"><LayoutTemplate className="h-4 w-4" />Rediger nettsiden</Button></Link>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-5 py-4">
            <div>
              <p className="text-sm font-semibold">{site.name}</p>
              <p className="font-mono text-xs text-muted">{`${org.slug}.${SITES_DOMAIN}`}</p>
            </div>
            {live ? (
              pending ? <Badge tone="amber">Publisert, med endringer som ikke er publisert</Badge> : <Badge tone="green">Publisert</Badge>
            ) : (
              <Badge tone="amber">Ikke publisert</Badge>
            )}
          </div>
          {!live && (
            <p className="border-b border-sand-200 bg-sol-50 px-5 py-3 text-sm">
              Nettsiden er ikke synlig for gjester ennå. Publiser den i nettsidebyggeren når du er fornøyd.
            </p>
          )}
          <div className="px-5 pt-4 text-xs font-semibold uppercase tracking-wider text-muted">Enheter på nettsiden ({shown.length})</div>
          {shown.length === 0 ? (
            <p className="p-5 text-sm text-muted">Ingen aktive enheter vises på nettsiden.</p>
          ) : (
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {shown.slice(0, 9).map((p) => (
                <div key={p.id}>
                  <Photo src={img(p.images[0], 500)} alt={p.name} className="h-36 w-full rounded-xl" />
                  <p className="mt-2 text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-muted">{p.city} · {p.maxGuests} gjester</p>
                  <p className="mt-1 text-sm">Grunnpris <b>{kr(p.baseRate)}</b> <span className="text-xs text-muted">per natt</span></p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><Globe className="h-4 w-4 text-fjord-500" />Nettside</p>
            <p className="mt-1 text-xs text-muted">Mal, farger, logo, tekster, enheter, eget domene og publisering styrer du i nettsidebyggeren.</p>
            <Link href="/app/nettside" className="mt-3 inline-flex"><Button size="sm"><LayoutTemplate className="h-3.5 w-3.5" />Åpne nettsidebyggeren</Button></Link>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><CreditCard className="h-4 w-4 text-fjord-500" />Betaling</p>
            <p className="mt-1 text-xs text-muted">Gjestene betaler med kort når de booker, og pengene går rett til deg. Utbetalinger og oppsett finner du under Betalinger.</p>
            <Link href="/app/betalinger" className="mt-3 inline-flex"><Button size="sm">Åpne Betalinger</Button></Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
