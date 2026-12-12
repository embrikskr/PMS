"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Ukjent underside på en publisert nettside. Tospråklig, siden vi ikke kjenner gjestens språk her. */
export default function SiteNotFound() {
  const path = usePathname();
  // På /s/<slug>/... går «hjem» til vertens forside; på underdomene/eget domene er det roten.
  const home = path.match(/^\/s\/[^/]+/)?.[0] ?? "/";
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <p className="text-6xl font-semibold">404</p>
      <p className="mt-4 text-[var(--muted)]">Fant ikke siden · Page not found</p>
      <Link href={home} className="mt-6 inline-block underline">Til forsiden · Home</Link>
    </main>
  );
}
