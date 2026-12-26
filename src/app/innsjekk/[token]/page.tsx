import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LangSwitcher } from "@/components/booking/LangSwitcher";
import { ct } from "@/lib/checkin/i18n";
import { CheckinError, publicCheckin } from "@/lib/checkin/service";
import { getGuestLang, GUEST_LANG_LOCALE, type GuestLang } from "@/lib/guest-lang";
import { guideUrl, publishedGuideToken } from "@/lib/guidebook/public";
import { formatGuestMoney } from "@/lib/payments/i18n";
import { CheckinSteps } from "./CheckinSteps";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string; id?: string }> };

/**
 * Gjestens innsjekkside: ID-sjekk (Stripe Identity), leiekontrakt og depositum, i den rekkefølgen
 * verten har slått på. Lenken sendes i meldingene ({{guest.checkin_url}}) og i stedet for dørkoden.
 */
export default async function CheckinPage({ params, searchParams }: Props) {
  const { token } = await params;
  const sp = await searchParams;
  const lang = await getGuestLang(sp.lang);
  const t = ct(lang);
  let data: Awaited<ReturnType<typeof publicCheckin>>;
  try {
    data = await publicCheckin(token, { returnedFromId: sp.id === "done" });
  } catch (e) {
    return (
      <Shell lang={lang}>
        <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-sand-200">
          <h1 className="font-display text-xl font-semibold text-fjord-900">{t.invalid}</h1>
          <p className="mt-2 text-sm text-muted">{e instanceof CheckinError && e.code === "invalid" ? t.invalidText : t.error}</p>
        </div>
      </Shell>
    );
  }
  const date = (iso: string) => new Date(iso).toLocaleDateString(GUEST_LANG_LOCALE[lang], { weekday: "long", day: "numeric", month: "long" });
  const guideToken = data.state.complete && data.property ? await publishedGuideToken(data.property.id) : null;
  const deposit = data.deposit
    ? {
        status: data.deposit.status,
        text:
          data.deposit.status === "held"
            ? t.depositHeld
            : data.deposit.status === "released" || data.deposit.status === "captured"
              ? t.depositReleased
              : data.deposit.status === "failed"
                ? t.depositFailed
                : t.depositText(formatGuestMoney(data.deposit.amount, data.deposit.currency, lang), data.deposit.daysBefore),
      }
    : null;

  return (
    <Shell lang={lang}>
      {data.property?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.property.image} alt="" className="mb-6 h-40 w-full rounded-2xl bg-[linear-gradient(135deg,#c1d3eb,#22426d)] object-cover" />
      )}
      <p className="text-sm text-muted">{t.pageTitle}</p>
      <h1 className="mt-1 font-display text-2xl font-semibold text-fjord-900">{t.hello(data.firstName)}</h1>
      <p className="mt-2 text-sm text-muted">{data.property ? t.intro(data.property.name) : t.introNoProperty}</p>
      {data.checkIn && <p className="mt-1 text-sm font-medium">{t.checkIn(date(data.checkIn))}</p>}

      {data.state.complete && (data.requireId || data.requireContract) && (
        <div className="mt-6 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" /> {t.allDone}
          </p>
          <p className="mt-1 text-sm text-emerald-800">{t.allDoneText}</p>
          {guideToken && (
            <Link href={`${guideUrl(guideToken)}?lang=${lang}`} className="mt-3 inline-flex h-10 items-center rounded-xl bg-fjord-700 px-4 text-sm font-semibold text-white hover:bg-fjord-800">
              {t.openGuide}
            </Link>
          )}
        </div>
      )}

      <CheckinSteps
        token={token}
        lang={lang}
        requireId={data.requireId}
        requireContract={data.requireContract}
        id={data.id}
        contract={data.contract}
        accepted={data.accepted ? { ...data.accepted, date: new Date(data.accepted.at).toLocaleString(GUEST_LANG_LOCALE[lang], { dateStyle: "long", timeStyle: "short" }) } : null}
        deposit={deposit}
        demo={data.demo}
      />
      <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
        <ShieldCheck className="h-3.5 w-3.5" /> {t.privacy}
      </p>
    </Shell>
  );
}

function Shell({ children, lang }: { children: React.ReactNode; lang: GuestLang }) {
  return (
    <div className="min-h-screen bg-sand-50" lang={lang}>
      <header className="border-b border-sand-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Logo />
          <LangSwitcher lang={lang} label="Språk / Language" />
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">{children}</main>
    </div>
  );
}
