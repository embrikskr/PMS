import { Lock } from "lucide-react";
import { company } from "@/lib/company";
import { GUEST_LANGS, GUEST_LANG_NAMES, type GuestLang } from "@/lib/guest-lang";
import { payT } from "@/lib/payments/i18n";
import { hostName } from "@/lib/payments/receipt";
import type { PaymentAccount } from "@/lib/payments/types";

/** Topp og bunn på betalingssidene: vertens navn/logo øverst, «Levert av …» diskret nederst. */
export function PayShell({ account, lang, path, children }: { account: PaymentAccount; lang: GuestLang; path: string; children: React.ReactNode }) {
  const t = payT(lang);
  const host = hostName(account);
  return (
    <>
      <header className="border-b border-sand-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <span className="flex min-w-0 items-center gap-2.5">
            {account.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={account.logoUrl} alt="" className="h-8 w-auto max-w-[120px] object-contain" />
            )}
            <span className="truncate font-display text-lg font-semibold text-fjord-900">{host}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted">
            <Lock className="h-3.5 w-3.5" /> {t.securePayment}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">{children}</main>
      <footer className="space-y-2 px-4 pb-10 text-center text-xs text-muted">
        <nav className="flex flex-wrap justify-center gap-x-3 gap-y-1" aria-label="Language">
          {GUEST_LANGS.map((l) => (
            <a key={l} href={`${path}?lang=${l}`} hrefLang={l} className={l === lang ? "font-medium text-ink" : "hover:text-ink"}>
              {GUEST_LANG_NAMES[l]}
            </a>
          ))}
        </nav>
        <p>{t.processedBy}</p>
        <p className="opacity-70">{t.poweredBy(company.product)}</p>
      </footer>
    </>
  );
}
