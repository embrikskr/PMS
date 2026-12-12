import { notFound } from "next/navigation";

/** Ukjente adresser under /app: vis dashbordets egen «fant ikke siden» (app/not-found.tsx) inne i rammen. */
export default function UnknownAppPage(): never {
  notFound();
}
