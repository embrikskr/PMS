import { notFound } from "next/navigation";
import { Mail, MapPin, Phone } from "lucide-react";
import { loadSite } from "@/lib/site/load";
import { headingFont } from "@/components/site/theme";

export default async function ContactPage({ params }: { params: Promise<{ site: string }> }) {
  const s = await loadSite((await params).site);
  if (!s || !s.config.showContact) notFound();
  const { config: c, t } = s;
  const rows = [
    c.email && { icon: Mail, label: t.email, value: c.email, href: `mailto:${c.email}` },
    c.phone && { icon: Phone, label: t.phone, value: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` },
    c.address && { icon: MapPin, label: t.address, value: c.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href: string }[];
  return (
    <main className="mx-auto max-w-3xl px-5 pt-12">
      <h1 className={`text-4xl sm:text-5xl ${headingFont(c)}`}>{t.contactTitle}</h1>
      <p className="mt-4 text-lg text-[var(--muted)]">{t.contactLead}</p>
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
      {c.email && (
        <a href={`mailto:${c.email}`} className="mt-8 inline-flex rounded-lg bg-[var(--p)] px-5 py-3 text-sm font-semibold text-[var(--on-p)] hover:opacity-90">{t.writeUs}</a>
      )}
    </main>
  );
}
