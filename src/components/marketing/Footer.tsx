import { LocalLink } from "./LocalLink";
import { Logo } from "@/components/brand/Logo";
import { features } from "@/lib/marketing/features";
import { solutions } from "@/lib/marketing/content";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { getI18n } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";
import { company, companyLine } from "@/lib/company";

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
        { href: "/databehandleravtale", name: n.dpa },
        { href: "/underleverandorer", name: n.subprocessors },
        { href: "/informasjonskapsler", name: n.cookies },
      ],
    },
  ];
}

export async function Footer() {
  const { t } = await getI18n();
  const groups = footerGroups(t);
  const legal = companyLine();
  return (
    <footer className="bg-fjord-900 text-fjord-100">
      <div className="mx-auto max-w-7xl px-5 pt-16 pb-10 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-fjord-100/80">
              {t.footer.about}
            </p>
            <p className="mt-6 text-sm text-fjord-200">{t.footer.madeIn}</p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="text-sm font-semibold text-white">{g.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <LocalLink href={l.href} className="text-sm text-fjord-100/80 hover:text-white">
                        {l.name}
                      </LocalLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-white/15 pt-8 text-xs text-fjord-200 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {company.product}. {t.footer.rights}
            {legal && <span className="block sm:inline"> {legal}</span>}
          </p>
          <LanguageSwitcher tone="light" />
        </div>
      </div>
    </footer>
  );
}
