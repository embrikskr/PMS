"use client";
import Link from "next/link";
import { CreditCard, ExternalLink, Globe, LayoutTemplate } from "lucide-react";
import { Badge, Button, Card, PageHeader, Photo } from "@/components/app/ui";
import { kr } from "@/lib/app/format";
import { img } from "@/lib/app/data";
import { useData } from "@/lib/app/store";
import { SITES_DOMAIN, readWebsiteSettings } from "@/lib/site/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useAppT } from "@/components/app/AppI18n";
import { siteBuilderText } from "@/i18n/messages/app/site";

/**
 * Oversikt over direktebooking. Alt som kan endres (utseende, tekst, enheter, domene, publisering)
 * ligger i nettsidebyggeren; denne siden viser bare status og lenker dit. Ingen egne innstillinger her.
 */
export default function DirectBookingPage() {
  const { properties, org } = useData();
  const builder = siteBuilderText[useAppT().locale];
  const t = builder.direct;
  const ws = readWebsiteSettings(org.settings, org, properties[0]?.images[0] ?? "", { demoPublished: !isSupabaseConfigured });
  const live = ws.published;
  const site = live ?? ws.draft;
  const active = properties.filter((p) => p.status === "aktiv");
  const shown = site.units ? site.units.map((id) => active.find((p) => p.id === id)).filter((p): p is (typeof active)[number] => !!p) : active;
  const pending = !!live && JSON.stringify(live) !== JSON.stringify(ws.draft);

  return (
    <div>
      <PageHeader
        title={t.title}
        translated
        actions={
          <>
            <a href={`/s/${org.slug}`} target="_blank" rel="noreferrer"><Button><ExternalLink className="h-4 w-4" />{live ? builder.open : builder.previewSite}</Button></a>
            <Link href="/app/nettside"><Button variant="primary"><LayoutTemplate className="h-4 w-4" />{t.edit}</Button></Link>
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
              pending ? <Badge tone="amber">{t.publishedPending}</Badge> : <Badge tone="green">{t.published}</Badge>
            ) : (
              <Badge tone="amber">{t.notPublished}</Badge>
            )}
          </div>
          {!live && (
            <p className="border-b border-sand-200 bg-sol-50 px-5 py-3 text-sm">
              {t.notVisible}
            </p>
          )}
          <div className="px-5 pt-4 text-xs font-semibold uppercase tracking-wider text-muted">{t.units(shown.length)}</div>
          {shown.length === 0 ? (
            <p className="p-5 text-sm text-muted">{t.noUnits}</p>
          ) : (
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {shown.slice(0, 9).map((p) => (
                <div key={p.id}>
                  <Photo src={img(p.images[0], 500)} alt={p.name} className="h-36 w-full rounded-xl" />
                  <p className="mt-2 text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-muted">{p.city} · {t.guests(p.maxGuests)}</p>
                  <p className="mt-1 text-sm">{t.baseRate} <b>{kr(p.baseRate)}</b> <span className="text-xs text-muted">{t.perNight}</span></p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><Globe className="h-4 w-4 text-fjord-500" />{builder.title}</p>
            <p className="mt-1 text-xs text-muted">{t.siteText}</p>
            <Link href="/app/nettside" className="mt-3 inline-flex"><Button size="sm"><LayoutTemplate className="h-3.5 w-3.5" />{t.openBuilder}</Button></Link>
          </Card>
          <Card className="p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><CreditCard className="h-4 w-4 text-fjord-500" />{t.payment}</p>
            <p className="mt-1 text-xs text-muted">{t.paymentText}</p>
            <Link href="/app/betalinger" className="mt-3 inline-flex"><Button size="sm">{t.openPayments}</Button></Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
