import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { features } from "@/lib/marketing/features";
import { solutions } from "@/lib/marketing/content";
import { BrandIcon } from "./ChannelLogos";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { getI18n } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";

function footerGroups(t: Messages) {
  const n = t.nav;
  return [
    {
      title: t.common.platform,
      links: [
        { href: "/funksjoner", name: t.common.allFeatures },
        ...features.slice(0, 7).map((f) => ({ href: `/funksjoner/${f.slug}`, name: t.features[f.slug]?.name ?? f.name })),
      ],
    },
    {
      title: t.common.solutions,
      links: [
        ...solutions.map((s) => ({ href: `/losninger/${s.slug}`, name: t.solutions[s.slug]?.name ?? s.name })),
        { href: "/integrasjoner", name: t.common.integrations },
        { href: "/priser", name: t.common.pricing },
        { href: "/bytt", name: n.switch },
      ],
    },
    {
      title: t.common.resources,
      links: [
        { href: "/blogg", name: n.blog },
        { href: "/hjelp", name: n.help },
        { href: "/kunder", name: n.pilot },
        { href: "/partnere", name: n.partners },
        { href: "/demo", name: t.common.bookDemo },
      ],
    },
    {
      title: t.common.company,
      links: [
        { href: "/om-oss", name: n.about },
        { href: "/karriere", name: n.careers },
        { href: "/kontakt", name: n.contact },
        { href: "/sikkerhet", name: n.securityShort },
        { href: "/personvern", name: n.privacy },
        { href: "/vilkar", name: n.terms },
        { href: "/informasjonskapsler", name: n.cookies },
      ],
    },
  ];
}

export async function Footer() {
  const { t } = await getI18n();
  const groups = footerGroups(t);
  return (
    <footer className="bg-fjord-950 text-fjord-100">
      <div className="mx-auto max-w-7xl px-5 pt-16 pb-10 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fjord-200">
              {t.footer.about}
            </p>
            <p className="mt-6 text-sm text-fjord-300">{t.footer.madeIn}</p>
            <div className="mt-6 flex gap-3">
              <a href="https://www.instagram.com" className="rounded-full bg-white/5 p-2.5 hover:bg-white/10" aria-label="Instagram">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 2c-2.7 0-3 0-4.1.1C4.3 2.2 2.2 4.3 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.1 3.6 2.2 5.7 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.6-.1 5.7-2.2 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.1-3.6-2.2-5.7-5.8-5.8C15 2 14.7 2 12 2Z"/></svg>
              </a>
              <a href="https://www.linkedin.com" className="rounded-full bg-white/5 p-2.5 hover:bg-white/10" aria-label="LinkedIn">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5Z"/></svg>
              </a>
              <a href="https://www.facebook.com" className="rounded-full bg-white/5 p-2.5 hover:bg-white/10" aria-label="Facebook">
                <BrandIcon name="messenger" mono className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="text-sm font-semibold text-white">{g.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-sm text-fjord-200 hover:text-white">
                        {l.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-8 text-xs text-fjord-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Fjordly. {t.footer.rights}</p>
          <LanguageSwitcher tone="light" />
        </div>
      </div>
    </footer>
  );
}
