import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mail, MapPin, Phone } from "lucide-react";
import { loadSite } from "@/lib/site/load";
import { siteMetadata } from "@/lib/site/seo";
import { headingFont } from "@/components/site/theme";
import { ContactForm } from "@/components/site/ContactForm";
import { SiteShell } from "@/components/site/SiteShell";

type Props = { params: Promise<{ site: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const s = await loadSite((await params).site, (await searchParams).lang);
  if (!s || !s.config.showContact) return {};
  return siteMetadata(s, { path: "/kontakt", title: `${s.t.contactTitle} · ${s.config.name}`, description: s.t.contactLead });
}

export default async function ContactPage({ params, searchParams }: Props) {
  const { site } = await params;
  const s = await loadSite(site, (await searchParams).lang);
  if (!s || !s.config.showContact) notFound();
  const { config: c, t } = s;
  const rows = [
    c.email && { icon: Mail, label: t.email, value: c.email, href: `mailto:${c.email}` },
    c.phone && { icon: Phone, label: t.phone, value: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` },
    c.address && { icon: MapPin, label: t.address, value: c.address, href: `https://www.openstreetmap.org/search?query=${encodeURIComponent(c.address.replace(/\s*\n\s*/g, ", "))}` },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href: string }[];
  // Skjemaet vises bare når det finnes en adresse å sende til.
  const canSend = !!(c.email || s.site.email);
  return (
    <SiteShell s={s}>
      <main className="mx-auto max-w-3xl px-5 pt-12">
        <h1 className={`text-4xl sm:text-5xl ${headingFont(c)}`}>{t.contactTitle}</h1>
        <p className="mt-4 text-lg text-[var(--muted)]">{t.contactLead}</p>
        {rows.length > 0 && (
          <ul className="mt-10 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {rows.map((r) => (
              <li key={r.label}>
                <a href={r.href} className="flex items-center gap-4 py-5 hover:text-[var(--p)]" target={r.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                  <r.icon className="h-5 w-5 text-[var(--a)]" />
                  <span className="w-24 text-sm text-[var(--muted)]">{r.label}</span>
                  <span className="whitespace-pre-line font-medium">{r.value}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {canSend && (
          <ContactForm
            site={site}
            lang={s.lang}
            labels={{ title: t.formTitle, name: t.formName, email: t.formEmail, phone: t.formPhone, message: t.formMessage, send: t.formSend, sending: t.formSending, sent: t.formSent, failed: t.formFailed }}
          />
        )}
      </main>
    </SiteShell>
  );
}
