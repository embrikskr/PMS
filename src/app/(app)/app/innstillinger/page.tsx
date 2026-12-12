"use client";
/**
 * Innstillinger. Alt som kan endres her lagres på organisasjonen eller profilen via
 * server actions. Det som ikke er bygget ennå er merket «Kommer snart».
 */
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { Bell, Building2, ChevronRight, CreditCard, Globe, Languages, Receipt, UserRound, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, PageHeader } from "@/components/app/ui";
import { ActionError, ComingSoon, InlineError, InlineNotice, SaveButton, useSave } from "@/components/app/ActionFeedback";
import { useData } from "@/lib/app/store";
import { saveLocale } from "@/i18n/client";
import { locales, localeNames, type Locale } from "@/i18n/config";
import { canManageTeam, ROLE_LABEL, isOrgRole } from "@/lib/data/team";
import { changePasswordAction, updateOrgAction, updateOrgSettingsAction, updateProfileAction } from "../actions";
import { MAX_BOOKING_TERMS } from "@/lib/data/validate";

const sections = [
  { id: "bedrift", label: "Bedrift", icon: Building2 },
  { id: "region", label: "Språk og region", icon: Languages },
  { id: "booking", label: "Direktebooking", icon: Globe },
  { id: "profil", label: "Min profil", icon: UserRound },
  { id: "varsler", label: "Varsler", icon: Bell },
] as const;
type S = (typeof sections)[number]["id"];

const links = [
  { href: "/app/innstillinger/team", label: "Team og roller", icon: Users },
  { href: "/app/innstillinger/betaling", label: "Betaling", icon: CreditCard },
  { href: "/app/abonnement", label: "Abonnement", icon: Receipt },
];

const COUNTRY_NAMES: Record<string, string> = { NO: "Norge", SE: "Sverige", DK: "Danmark", FI: "Finland" };
const CURRENCY_NAMES: Record<string, string> = { NOK: "NOK – norske kroner", SEK: "SEK – svenske kroner", DKK: "DKK – danske kroner", EUR: "EUR – euro" };
const TIMEZONE_NAMES: Record<string, string> = { "Europe/Oslo": "Oslo", "Europe/Stockholm": "Stockholm", "Europe/Copenhagen": "København", "Europe/Helsinki": "Helsingfors" };

const field = "mt-1 h-10 w-full rounded-xl bg-white px-3 text-sm ring-1 ring-sand-300 outline-none focus:ring-fjord-400 disabled:bg-sand-50 disabled:text-muted";

function Label({ text, hint, children, className }: { text: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="text-xs font-medium text-muted">{text}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sand-200 px-5 py-3">{children}</div>;
}

export default function SettingsPage() {
  const { user } = useData();
  const [s, setS] = useState<S>("bedrift");
  const admin = canManageTeam(user.role);
  const item = "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm cursor-pointer";
  return (
    <div>
      <PageHeader title="Innstillinger" />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {sections.map((x) => (
            <button key={x.id} onClick={() => setS(x.id)} aria-current={s === x.id ? "page" : undefined} className={clsx(item, s === x.id ? "bg-white font-medium shadow-sm ring-1 ring-sand-200" : "text-muted hover:bg-sand-100")}>
              <x.icon className="h-4 w-4" />{x.label}
            </button>
          ))}
          <span className="my-1 hidden h-px bg-sand-200 lg:block" />
          {links.map((x) => (
            <Link key={x.href} href={x.href} className={clsx(item, "text-muted hover:bg-sand-100")}>
              <x.icon className="h-4 w-4" /><span className="flex-1">{x.label}</span><ChevronRight className="hidden h-3.5 w-3.5 lg:block" />
            </Link>
          ))}
        </nav>

        <div className="space-y-6">
          {!admin && (s === "bedrift" || s === "region" || s === "booking") && <InlineNotice>Bare eier og administrator kan endre disse innstillingene.</InlineNotice>}
          {s === "bedrift" && <CompanyForm canEdit={admin} />}
          {s === "region" && <RegionForm canEdit={admin} />}
          {s === "booking" && <DirectBookingForm canEdit={admin} />}
          {s === "profil" && <ProfileForms />}
          {s === "varsler" && (
            <Card>
              <CardHeader title="Varsler" action={<ComingSoon />} />
              <p className="px-5 pb-5 text-sm text-muted">Her kommer valg for hvilke hendelser du vil ha varsel om, som ny booking, avbestilling og nye meldinger. Foreløpig sendes det ingen varsler til teamet herfra.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Bedrift ----------

function CompanyForm({ canEdit }: { canEdit: boolean }) {
  const { org } = useData();
  const initial = { name: org.name, orgNumber: org.orgNumber ?? "", address: org.address ?? "", postalCode: org.postalCode ?? "", city: org.city ?? "", country: org.country ?? "NO", email: org.email ?? "", phone: org.phone ?? "" };
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const save = useSave();
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const inp = (k: keyof typeof f) => ({ value: f[k], disabled: !canEdit, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }), className: field });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const snapshot = f;
        if (await save.run(() => updateOrgAction(f))) setSaved(snapshot);
      }}
    >
      <Card>
        <CardHeader title="Bedriftsopplysninger" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Label text="Navn på bedrift eller utleie"><input {...inp("name")} required maxLength={120} /></Label>
          <Label text="Organisasjonsnummer"><input {...inp("orgNumber")} maxLength={30} /></Label>
          <Label text="Adresse" className="sm:col-span-2"><input {...inp("address")} maxLength={160} /></Label>
          <Label text="Postnummer"><input {...inp("postalCode")} maxLength={12} /></Label>
          <Label text="Poststed"><input {...inp("city")} maxLength={80} /></Label>
          <Label text="Land">
            <select {...inp("country")}>{Object.entries(COUNTRY_NAMES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          </Label>
          <span className="hidden sm:block" />
          <Label text="Kontakt-e-post"><input {...inp("email")} type="email" maxLength={254} /></Label>
          <Label text="Telefon"><input {...inp("phone")} type="tel" maxLength={30} /></Label>
        </div>
        {canEdit && (
          <Footer>
            <ActionError state={save} className="mr-auto" />
            <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
          </Footer>
        )}
      </Card>
    </form>
  );
}

// ---------- Språk og region ----------

function RegionForm({ canEdit }: { canEdit: boolean }) {
  const { org } = useData();
  const initial = {
    locale: org.locale ?? "nb",
    currency: org.currency,
    timezone: org.timezone ?? "Europe/Oslo",
    defaultCheckInTime: (org.settings.default_check_in_time as string) || "15:00",
    defaultCheckOutTime: (org.settings.default_check_out_time as string) || "11:00",
  };
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const save = useSave();
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const inp = (k: keyof typeof f) => ({ value: f[k], disabled: !canEdit, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }), className: field });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const snapshot = f;
        // Språket gjelder også dashbordet i denne nettleseren: sett det før siden friskes opp.
        if (await save.run(async () => {
          const r = await updateOrgAction(f);
          if (r.ok && (locales as readonly string[]).includes(f.locale)) saveLocale(f.locale as Locale);
          return r;
        })) setSaved(snapshot);
      }}
    >
      <Card>
        <CardHeader title="Språk og region" />
        <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
          <Label text="Språk" hint="Språket i dashbordet.">
            <select {...inp("locale")}>{locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}</select>
          </Label>
          <Label text="Valuta" hint="Brukes for nye eiendommer.">
            <select {...inp("currency")}>{Object.entries(CURRENCY_NAMES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          </Label>
          <Label text="Tidssone">
            <select {...inp("timezone")}>{Object.entries(TIMEZONE_NAMES).map(([z, n]) => <option key={z} value={z}>{n}</option>)}</select>
          </Label>
          <span className="hidden sm:block" />
          <Label text="Standard innsjekk fra" hint="Brukes når du legger til nye eiendommer."><input type="time" required {...inp("defaultCheckInTime")} /></Label>
          <Label text="Standard utsjekk innen"><input type="time" required {...inp("defaultCheckOutTime")} /></Label>
        </div>
        {canEdit && (
          <Footer>
            <ActionError state={save} className="mr-auto" />
            <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
          </Footer>
        )}
      </Card>
    </form>
  );
}

// ---------- Direktebooking ----------

function DirectBookingForm({ canEdit }: { canEdit: boolean }) {
  const { org } = useData();
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const initial = { booking_email: str(org.settings.booking_email), booking_terms: str(org.settings.booking_terms) };
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const save = useSave();
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const snapshot = f;
        if (await save.run(() => updateOrgSettingsAction(f))) setSaved(snapshot);
      }}
    >
      <Card>
        <CardHeader title="Direktebooking" />
        <div className="grid gap-4 px-5 pb-5">
          <Label text="E-post for varsler om nye bookinger" hint="Hit sendes «Ny direktebooking» når en gjest har betalt. Tomt felt: e-postadressen på nettsiden din brukes, ellers eierens innloggingsadresse." className="sm:max-w-md">
            <input type="email" value={f.booking_email} disabled={!canEdit} onChange={(e) => setF({ ...f, booking_email: e.target.value })} maxLength={254} className={field} />
          </Label>
          <Label text="Egne bookingvilkår (valgfritt)" hint="Vises for gjesten før betaling på bookingsiden din. Tomt felt: standardvilkårene brukes. Skriv ren tekst med en tom linje mellom avsnittene. Teksten vises slik du skriver den, uansett hvilket språk gjesten har valgt. Avbestillingsreglene dine legges til automatisk (de settes under Betaling).">
            <textarea
              value={f.booking_terms}
              disabled={!canEdit}
              onChange={(e) => setF({ ...f, booking_terms: e.target.value })}
              rows={14}
              maxLength={MAX_BOOKING_TERMS}
              className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm leading-relaxed ring-1 ring-sand-300 outline-none focus:ring-fjord-400 disabled:bg-sand-50 disabled:text-muted"
            />
          </Label>
        </div>
        {canEdit && (
          <Footer>
            <ActionError state={save} className="mr-auto" />
            <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
          </Footer>
        )}
      </Card>
    </form>
  );
}

// ---------- Profil ----------

function ProfileForms() {
  const { user, team, mode } = useData();
  const me = team.find((m) => m.id === user.id) ?? (mode === "demo" ? team.find((m) => m.roleId === "owner") : undefined);
  const initial = { name: user.name, phone: me?.phone ?? "" };
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const save = useSave();
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwDone, setPwDone] = useState(false);
  const pwSave = useSave();
  const demo = mode === "demo";

  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const snapshot = f;
          if (await save.run(() => updateProfileAction(f))) setSaved(snapshot);
        }}
      >
        <Card>
          <CardHeader title="Min profil" action={<Badge>{isOrgRole(user.role) ? ROLE_LABEL[user.role] : user.role}</Badge>} />
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            <Label text="Navn"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} maxLength={120} autoComplete="name" className={field} /></Label>
            <Label text="Telefon"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} type="tel" maxLength={30} autoComplete="tel" className={field} /></Label>
            <Label text="E-post" hint={demo ? "Demo: ingen innlogget konto." : "Innloggingsadressen din. Kan ikke endres her."} className="sm:col-span-2">
              <input value={user.email ?? ""} disabled readOnly className={field} />
            </Label>
          </div>
          <Footer>
            <ActionError state={save} className="mr-auto" />
            <SaveButton type="submit" state={save} dirty={dirty} disabled={!dirty} />
          </Footer>
        </Card>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setPwError(null);
          setPwDone(false);
          if (pw.next.length < 8) return setPwError("Det nye passordet må ha minst 8 tegn.");
          if (pw.next !== pw.confirm) return setPwError("Passordene er ikke like.");
          if (await pwSave.run(() => changePasswordAction(pw.current, pw.next), { refresh: false })) {
            setPw({ current: "", next: "", confirm: "" });
            setPwDone(true);
          }
        }}
      >
        <Card>
          <CardHeader title="Bytt passord" />
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
            <Label text="Nåværende passord"><input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required disabled={demo} autoComplete="current-password" className={field} /></Label>
            <Label text="Nytt passord"><input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required minLength={8} disabled={demo} autoComplete="new-password" className={field} /></Label>
            <Label text="Gjenta nytt passord"><input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={8} disabled={demo} autoComplete="new-password" className={field} /></Label>
          </div>
          <Footer>
            {demo && <span className="mr-auto text-xs text-muted">Passordbytte er ikke tilgjengelig i demo, fordi det ikke finnes en innlogget konto.</span>}
            {pwError && <InlineError className="mr-auto">{pwError}</InlineError>}
            <ActionError state={pwSave} className="mr-auto" />
            {pwDone && <InlineNotice className="mr-auto">Passordet er byttet.</InlineNotice>}
            <Button type="submit" variant="primary" disabled={demo || pwSave.status === "saving"}>{pwSave.status === "saving" ? "Bytter …" : "Bytt passord"}</Button>
          </Footer>
        </Card>
      </form>
    </>
  );
}
