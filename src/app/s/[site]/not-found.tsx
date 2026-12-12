import Link from "next/link";

export default function SiteNotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <p className="text-6xl font-semibold">404</p>
      <Link href="/" className="mt-6 inline-block underline">←</Link>
    </main>
  );
}
