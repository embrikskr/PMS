"use client";
import { useState } from "react";
import { Car, Check, Clock, Copy, ExternalLink, FileText, Heart, KeyRound, Languages, Lock, LogOut, MapPin, Phone, ScrollText, ShieldCheck, ShoppingBag, Siren, Wifi } from "lucide-react";
import { LangSwitcher } from "@/components/booking/LangSwitcher";
import { bt, fmtDate, fmtMoney } from "@/lib/booking/i18n";
import { company } from "@/lib/company";
import type { GuestLang } from "@/lib/guest-lang";
import type { GuestStay } from "@/lib/guidebook/stay";
import type { GuestAccess } from "@/lib/guidebook/guest";
import { ggt } from "@/lib/guidebook/guest-i18n";
import { GUEST_LANG_LOCALE } from "@/lib/guest-lang";
import { GuideChat } from "./GuideChat";
import type { PublicGuidebook, SectionKind } from "@/lib/guidebook/types";

const ICONS: Record<SectionKind, React.ComponentType<{ className?: string }>> = {
  welcome: Heart,
  arrival: KeyRound,
  wifi: Wifi,
  rules: ScrollText,
  parking: Car,
  checkout: LogOut,
  tips: MapPin,
  emergency: Siren,
  custom: FileText,
};

function CopyButton({ text, labels }: { text: string; labels: { copy: string; copied: string } }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-medium hover:bg-white/25"
    >
      {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {done ? labels.copied : labels.copy}
    </button>
  );
}

function mapsLink(q: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Selve gjesteguiden. Brukes av den offentlige siden og forhåndsvisningen i editoren. */
export function GuideView({
  guide,
  compact = false,
  lang = "nb",
  stay = null,
  product = company.product,
  switcher = false,
  access = null,
  wifiNote = null,
  chat = null,
  translatedHref = null,
}: {
  guide: PublicGuidebook;
  compact?: boolean;
  /** Språk for fast tekst (innholdet er vertens eget). */
  lang?: GuestLang;
  /** Gjestens eget opphold, når lenken kom fra bookingbekreftelsen. */
  stay?: GuestStay | null;
  product?: string;
  switcher?: boolean;
  /** Gjestens personlige del: dørkode, Wi-Fi, ID-sjekk, tillegg. */
  access?: GuestAccess | null;
  /** Wi-Fi-passordet holdes tilbake: «på innsjekkdagen» (personlig lenke) eller «i din personlige lenke». */
  wifiNote?: "checkin_day" | "personal" | null;
  /** «Spør guiden». */
  chat?: { token: string; keys: { b?: string; g?: string } | null } | null;
  /** Innholdet er maskinoversatt: lenke til originalen. */
  translatedHref?: string | null;
}) {
  const t = bt(lang);
  const tg = ggt(lang);
  const f = guide.facts;
  const sections = guide.sections.filter((s) => !s.hidden);
  return (
    <div className="bg-sand-50 text-ink">
      <header className="relative overflow-hidden bg-fjord-900 text-white">
        {guide.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={guide.coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,26,27,0.15),rgba(6,26,27,0.85))]" />
        {switcher && (
          <div className="absolute right-4 top-4 z-10 rounded-lg bg-white/90">
            <LangSwitcher lang={lang} label={t.language} />
          </div>
        )}
        <div className={`relative mx-auto max-w-2xl px-5 ${compact ? "pt-16 pb-6" : "pt-28 pb-8 sm:pt-40"}`}>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/70">{[guide.propertyName, guide.city].filter(Boolean).join(" · ")}</p>
          <h1 className={`mt-2 font-display font-semibold leading-tight ${compact ? "text-2xl" : "text-3xl sm:text-4xl"}`}>{guide.title}</h1>
          {guide.intro && <p className="mt-3 max-w-xl text-sm text-white/85 sm:text-base">{guide.intro}</p>}
          {translatedHref && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-white/75">
              <Languages className="h-3.5 w-3.5" />
              {tg.translated} ·{" "}
              <a href={translatedHref} className="underline hover:text-white">
                {tg.showOriginal}
              </a>
            </p>
          )}
        </div>
      </header>

      <div className={`mx-auto max-w-2xl px-4 ${compact ? "-mt-3" : "-mt-5"} relative`}>
        {stay && <StayCard stay={stay} lang={lang} checkInTime={f.checkInTime} arrivalId={sections.find((s) => s.kind === "arrival")?.id} />}
        {access && <AccessCard access={access} lang={lang} />}
        <div className={`grid grid-cols-2 gap-2 ${compact ? "" : "sm:grid-cols-4"}`}>
          {(f.checkInTime || f.checkOutTime) && (
            <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand-200">
              <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
                <Clock className="h-3 w-3" />
                {t.guideInOut}
              </p>
              <p className="mt-0.5 text-sm font-semibold">
                {f.checkInTime ?? "–"} / {f.checkOutTime ?? "–"}
              </p>
            </div>
          )}
          {f.wifiName && (
            <div className="col-span-2 rounded-2xl bg-fjord-800 p-3 text-white shadow-sm">
              <p className="flex items-center justify-between text-[11px] font-medium text-white/70">
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" />
                  Wi-Fi
                </span>
                {f.wifiPassword && <CopyButton text={f.wifiPassword} labels={{ copy: t.guideCopy, copied: t.guideCopied }} />}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold">
                {f.wifiName}
                {f.wifiPassword && <span className="font-normal text-white/80"> · {f.wifiPassword}</span>}
              </p>
              {!f.wifiPassword && wifiNote && (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/70">
                  <Lock className="h-3 w-3" />
                  {wifiNote === "checkin_day" ? tg.wifiOnCheckIn : tg.wifiPersonal}
                </p>
              )}
            </div>
          )}
          {f.hostPhone && (
            <a href={`tel:${f.hostPhone.replace(/\s/g, "")}`} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sand-200 hover:ring-fjord-300">
              <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
                <Phone className="h-3 w-3" />
                {f.hostName ?? t.guideHost}
              </p>
              <p className="mt-0.5 truncate text-sm font-semibold text-fjord-700">{f.hostPhone}</p>
            </a>
          )}
        </div>

        {f.address && (
          <a href={f.mapUrl || mapsLink(f.address)} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm ring-1 ring-sand-200 hover:ring-fjord-300">
            <MapPin className="h-4 w-4 shrink-0 text-fjord-500" />
            <span className="flex-1">{f.address}</span>
            <span className="text-xs font-medium text-fjord-600">{t.guideShowMap}</span>
          </a>
        )}

        {access && access.addonUrl && access.addons.length > 0 && <AddonCard access={access} lang={lang} />}

        {!compact && sections.length > 3 && (
          <nav className="mt-6 flex gap-2 overflow-x-auto pb-1" aria-label={t.guideContents}>
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium ring-1 ring-sand-200 hover:bg-fjord-50">
                {s.title}
              </a>
            ))}
          </nav>
        )}

        <div className="mt-6 space-y-4 pb-16">
          {sections.map((s) => {
            const Icon = ICONS[s.kind] ?? FileText;
            return (
              <section key={s.id} id={s.id} className="scroll-mt-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand-200">
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-fjord-900">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-fjord-50 text-fjord-600">
                    <Icon className="h-4 w-4" />
                  </span>
                  {s.title}
                </h2>
                {s.body && <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{s.body}</p>}
                {s.images && s.images.length > 0 && (
                  <div className={`mt-4 grid gap-2 ${s.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                    {s.images.map((src, i) => (
                      <a key={i} href={src} target="_blank" rel="noreferrer" className={s.images!.length === 3 && i === 0 ? "col-span-2" : ""}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt={`${s.title} ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover ring-1 ring-sand-200" />
                      </a>
                    ))}
                  </div>
                )}
                {s.items && s.items.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {s.items.map((it, i) => (
                      <li key={i} className="rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">
                              {it.name}
                              {it.category && <span className="ml-2 rounded-full bg-fjord-50 px-2 py-0.5 text-[10px] font-medium text-fjord-700">{it.category}</span>}
                            </p>
                            {it.description && <p className="mt-0.5 text-sm text-ink/75">{it.description}</p>}
                          </div>
                          <a
                            href={it.url || mapsLink(`${it.name} ${guide.city ?? ""}`)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={t.guideOpen(it.name)}
                            className="rounded-lg p-1.5 text-fjord-600 hover:bg-white"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
      <footer className={`text-center text-xs text-muted ${chat ? "pb-24" : "pb-10"}`}>
        {guide.orgName} · {t.guideMadeWith(product)}
      </footer>
      {chat && (
        <GuideChat
          token={chat.token}
          lang={lang}
          keys={chat.keys}
          host={{ name: f.hostName, phone: f.hostPhone }}
          sections={sections.map((s) => ({ id: s.id, title: s.title }))}
        />
      )}
    </div>
  );
}

function fmtTime(iso: string, lang: GuestLang) {
  try {
    return new Intl.DateTimeFormat(GUEST_LANG_LOCALE[lang], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** Dørkode og ID-sjekk, på gjestens personlige lenke. Låses opp på innsjekkdagen. */
function AccessCard({ access, lang }: { access: GuestAccess; lang: GuestLang }) {
  const tg = ggt(lang);
  const t = bt(lang);
  if (access.phase === "after") {
    return <p className="mb-2 rounded-2xl bg-white p-4 text-sm shadow-sm ring-1 ring-sand-200">{tg.stayOver}</p>;
  }
  if (!access.hasDoorCode && !access.verifyUrl && !access.wifiGated) return null;
  return (
    <section className="mb-2 rounded-2xl bg-fjord-900 p-4 text-white shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <KeyRound className="h-4 w-4" />
        {tg.accessTitle}
      </h2>
      {access.verifyUrl ? (
        <div className="mt-2">
          <p className="text-sm text-white/85">{tg.verifyFirst}</p>
          <a href={access.verifyUrl} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-fjord-900 hover:bg-sand-50">
            <ShieldCheck className="h-4 w-4" />
            {tg.verifyButton}
          </a>
        </div>
      ) : !access.unlocked ? (
        <p className="mt-2 flex items-start gap-2 text-sm text-white/85">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          {tg.unlocksOn(fmtDate(access.checkInDay, lang, { weekday: "long", day: "numeric", month: "long" }))}
        </p>
      ) : access.doorCodes.length > 0 ? (
        <div className="mt-3 space-y-2">
          {access.doorCodes.map((c, i) => (
            <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-white/10 p-3">
              <div>
                <p className="text-[11px] font-medium text-white/70">{c.lock || tg.doorCode}</p>
                <p className="font-mono text-2xl font-semibold tracking-[0.2em]">{c.code}</p>
                {c.validFrom && c.validTo && <p className="text-[11px] text-white/70">{tg.valid(fmtTime(c.validFrom, lang), fmtTime(c.validTo, lang))}</p>}
              </div>
              <CopyButton text={c.code} labels={{ copy: t.guideCopy, copied: t.guideCopied }} />
            </div>
          ))}
          <p className="text-xs text-white/75">{tg.unlocksToday}</p>
        </div>
      ) : access.hasDoorCode ? (
        <p className="mt-2 text-sm text-white/85">{tg.noCodeYet}</p>
      ) : null}
    </section>
  );
}

/** Tilleggsbutikken (ved, sengetøy, sen utsjekk) rett i guiden. */
function AddonCard({ access, lang }: { access: GuestAccess; lang: GuestLang }) {
  const tg = ggt(lang);
  const nf = new Intl.NumberFormat(GUEST_LANG_LOCALE[lang]);
  return (
    <section className="mt-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand-200">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-fjord-900">
        <ShoppingBag className="h-4 w-4 text-fjord-600" />
        {tg.extrasTitle}
      </h2>
      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {access.addons.map((a, i) => (
          <li key={i} className="w-40 shrink-0 rounded-xl bg-sand-50 p-3 ring-1 ring-sand-200">
            <p className="truncate text-sm font-semibold">{a.name}</p>
            <p className="mt-0.5 text-xs text-muted">{tg.price(nf.format(a.price))}</p>
          </li>
        ))}
      </ul>
      <a href={access.addonUrl!} className="mt-3 inline-flex h-10 items-center rounded-xl bg-fjord-700 px-4 text-sm font-semibold text-white hover:bg-fjord-800">
        {tg.extrasCta}
      </a>
    </section>
  );
}

/** Oppholdet til gjesten som åpnet lenken fra bekreftelsen: datoer, status og betaling. */
function StayCard({ stay, lang, checkInTime, arrivalId }: { stay: GuestStay; lang: GuestLang; checkInTime?: string; arrivalId?: string }) {
  const t = bt(lang);
  const money = (n: number) => fmtMoney(n, stay.currency, lang);
  const status = stay.status === "confirmed" ? t.stayConfirmed : stay.status === "awaiting_payment" ? t.stayAwaitingPayment : t.stayExpired;
  return (
    <section className="mb-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand-200">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-fjord-900">{t.stayTitle}</h2>
        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${stay.status === "confirmed" ? "bg-fjord-50 text-fjord-700" : "bg-sol-50 text-sol-600"}`}>{status}</span>
      </div>
      <p className="mt-2 text-sm font-medium">
        {fmtDate(stay.checkIn, lang, { weekday: "short", day: "numeric", month: "long" })} – {fmtDate(stay.checkOut, lang, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {t.nights(stay.nights)} · {t.guests(stay.guests)} · {stay.bookingCode}
      </p>
      {stay.status !== "expired" && (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-[11px] font-medium text-muted">{t.stayPaid}</dt>
            <dd className="font-semibold tabular-nums">{money(stay.paid)}</dd>
          </div>
          {stay.outstanding > 0 && (
            <div>
              <dt className="text-[11px] font-medium text-muted">{t.stayOutstanding}</dt>
              <dd className="font-semibold tabular-nums">{money(stay.outstanding)}</dd>
            </div>
          )}
        </dl>
      )}
      {stay.payUrl && (
        <a href={stay.payUrl} className="mt-3 inline-flex h-10 items-center rounded-xl bg-fjord-700 px-4 text-sm font-semibold text-white hover:bg-fjord-800">
          {t.stayPayNow}
        </a>
      )}
      {stay.status === "confirmed" && checkInTime && stay.daysUntilCheckIn >= 0 && <p className="mt-3 text-sm">{t.stayCheckInFrom(checkInTime)}</p>}
      {stay.status === "confirmed" && arrivalId && stay.daysUntilCheckIn >= 0 && stay.daysUntilCheckIn <= 3 && (
        <a href={`#${arrivalId}`} className="mt-1 inline-block text-sm font-medium text-fjord-700 underline">
          {t.stayArrivalSoon}
        </a>
      )}
    </section>
  );
}
