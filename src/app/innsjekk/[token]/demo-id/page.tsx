import { ScanFace } from "lucide-react";
import { ct } from "@/lib/checkin/i18n";
import { idDemoAllowed } from "@/lib/checkin/stripe-identity";
import { getGuestLang } from "@/lib/guest-lang";
import { DemoButtons } from "./DemoButtons";

export const dynamic = "force-dynamic";

/** Står i stedet for Stripes ID-side når STRIPE_SECRET_KEY mangler (bare lokalt). */
export default async function DemoIdPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { token } = await params;
  const lang = await getGuestLang((await searchParams).lang);
  const t = ct(lang);
  if (!idDemoAllowed()) return <p className="p-10 text-center text-sm text-muted">{t.invalidText}</p>;
  return (
    <div className="grid min-h-screen place-items-center bg-[#635bff]/10 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-lg">
        <ScanFace className="mx-auto h-10 w-10 text-[#635bff]" />
        <h1 className="mt-3 text-lg font-semibold">{t.demoTitle}</h1>
        <p className="mt-2 text-sm text-muted">{t.demoText}</p>
        <DemoButtons token={token} lang={lang} approve={t.demoApprove} reject={t.demoReject} />
      </div>
    </div>
  );
}
