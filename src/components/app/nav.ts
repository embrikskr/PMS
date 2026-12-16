import {
  LayoutDashboard,
  CalendarDays,
  BookOpenCheck,
  MessagesSquare,
  ClipboardCheck,
  Home,
  Users,
  Star,
  TrendingUp,
  Wallet,
  BarChart3,
  Share2,
  Globe,
  Workflow,
  BookOpen,
  Sparkles,
  Settings,
  CreditCard,
  KeyRound,
  MountainSnow,
  Fingerprint,
  Handshake,
  FileSpreadsheet,
  Plug,
  Scale,
  FilePen,
  LayoutTemplate,
  type LucideIcon,
} from "lucide-react";
import { features } from "@/lib/features";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Drift",
    items: [
      { href: "/app", label: "Oversikt", icon: LayoutDashboard },
      { href: "/app/kalender", label: "Kalender", icon: CalendarDays },
      { href: "/app/bookinger", label: "Bookinger", icon: BookOpenCheck },
      { href: "/app/innboks", label: "Innboks", icon: MessagesSquare },
      { href: "/app/oppgaver", label: "Oppgaver", icon: ClipboardCheck },
      { href: "/app/hytte", label: "Hyttedrift", icon: MountainSnow },
      { href: "/app/smartlas", label: "Smartlås", icon: KeyRound },
      ...(features.idCheck ? [{ href: "/app/id-verifisering", label: "ID-sjekk", icon: Fingerprint }] : []),
      { href: "/app/avtaler", label: "Avtaler og depositum", icon: FilePen },
    ],
  },
  {
    label: "Portefølje",
    items: [
      { href: "/app/eiendommer", label: "Eiendommer", icon: Home },
      { href: "/app/gjester", label: "Gjester", icon: Users },
      { href: "/app/anmeldelser", label: "Anmeldelser", icon: Star },
    ],
  },
  {
    label: "Inntekter",
    items: [
      { href: "/app/prising", label: "Smart prising", icon: TrendingUp },
      { href: "/app/okonomi", label: "Økonomi", icon: Wallet },
      { href: "/app/eiere", label: "Eiere", icon: Handshake },
      { href: "/app/betalinger", label: "Betalinger", icon: CreditCard },
      { href: "/app/innsikt", label: "Innsikt", icon: BarChart3 },
      { href: "/app/rapporter", label: "Rapporter", icon: FileSpreadsheet },
      { href: "/app/regler", label: "Regler og registrering", icon: Scale },
    ],
  },
  {
    label: "Distribusjon",
    items: [
      { href: "/app/kanaler", label: "Kanaler", icon: Share2 },
      { href: "/app/nettside", label: "Nettside", icon: LayoutTemplate },
      { href: "/app/direktebooking", label: "Direktebooking", icon: Globe },
      { href: "/app/automatisering", label: "Automatisering", icon: Workflow },
      { href: "/app/guidebok", label: "Gjesteguide", icon: BookOpen },
      { href: "/app/integrasjoner", label: "Integrasjoner", icon: Plug },
    ],
  },
];

export const bottomNav: NavItem[] = [
  { href: "/app/ai", label: "Polaris AI", icon: Sparkles },
  { href: "/app/innstillinger", label: "Innstillinger", icon: Settings },
];

export const allNav = [...navGroups.flatMap((g) => g.items), ...bottomNav];

/** Ute av menyen for pilotkundene (se features.fullMenu). Sidene virker fortsatt via lenker og adresse. */
export const PILOT_HIDDEN: readonly string[] = [
  "/app/hytte",
  "/app/smartlas",
  "/app/avtaler",
  "/app/anmeldelser",
  "/app/eiere",
  "/app/betalinger",
  "/app/rapporter",
  "/app/regler",
  "/app/direktebooking",
  "/app/integrasjoner",
];

/**
 * Menyen filtrert på hvilke lenker brukeren får se. allowedHrefs udefinert = alt vises.
 * Layouten sender inn resultatet av visibleNav(role, hrefs) fra src/lib/permissions.ts.
 */
export function filterNav(allowedHrefs?: readonly string[]) {
  const ok = (i: NavItem) =>
    (!allowedHrefs || allowedHrefs.includes(i.href)) && (features.fullMenu || !PILOT_HIDDEN.includes(i.href));
  return {
    groups: navGroups.map((g) => ({ ...g, items: g.items.filter(ok) })).filter((g) => g.items.length > 0),
    bottom: bottomNav.filter(ok),
    all: allNav.filter(ok),
  };
}
