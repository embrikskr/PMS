import Link from "next/link";

/** Vises når en side eller et element under /app ikke finnes (f.eks. slettet eiendom). */
export default function AppNotFound() {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-sand-200 bg-white p-8 text-center">
      <p className="font-display text-xl font-semibold">Fant ikke siden</p>
      <p className="mt-2 text-sm text-muted">Det du leter etter finnes ikke, eller er slettet eller arkivert.</p>
      <Link href="/app" className="mt-6 inline-flex h-9 items-center rounded-xl bg-fjord-800 px-3.5 text-sm font-medium text-white shadow-sm hover:bg-fjord-700">
        Til oversikten
      </Link>
    </div>
  );
}
