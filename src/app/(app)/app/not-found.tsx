import Link from "next/link";
import { getLocale } from "@/i18n/server";
import { shellText } from "@/i18n/messages/app/shell";

/** Vises når en side eller et element under /app ikke finnes (f.eks. slettet eiendom). */
export default async function AppNotFound() {
  const t = shellText[await getLocale()].notFound;
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-sand-200 bg-white p-8 text-center">
      <p className="font-display text-xl font-semibold">{t.title}</p>
      <p className="mt-2 text-sm text-muted">{t.text}</p>
      <Link href="/app" className="mt-6 inline-flex h-9 items-center rounded-xl bg-fjord-800 px-3.5 text-sm font-medium text-white shadow-sm hover:bg-fjord-700">
        {t.home}
      </Link>
    </div>
  );
}
