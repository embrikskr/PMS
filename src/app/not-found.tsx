import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export default function NotFound() {
  return (
    <div className="topo-lines flex min-h-screen flex-col items-center justify-center bg-sand-100 px-6 text-center">
      <Link href="/" aria-label="Til forsiden"><Logo /></Link>
      <p className="mt-12 font-display text-8xl font-semibold text-fjord-800">404</p>
      <h1 className="mt-4 font-display text-3xl font-semibold text-fjord-900">Her var det bare tåke.</h1>
      <p className="mt-3 max-w-md text-muted">Siden du leter etter finnes ikke, eller har flyttet. Prøv forsiden, eller spør oss.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-full bg-fjord-800 px-5 py-3 font-medium text-white hover:bg-fjord-700">Til forsiden</Link>
        <Link href="/kontakt" className="rounded-full bg-white px-5 py-3 font-medium text-fjord-800 ring-1 ring-fjord-800/15">Kontakt oss</Link>
      </div>
    </div>
  );
}
