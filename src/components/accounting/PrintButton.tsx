"use client";
import { Printer } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { financeText } from "@/i18n/messages/app/finance";

/** Utskriftssidene ligger utenfor dashbordet, så språket sendes inn av siden. */
export function PrintButton({ locale = "nb" }: { locale?: Locale }) {
  return (
    <button onClick={() => window.print()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-fjord-800 px-3.5 text-sm font-medium text-white hover:bg-fjord-700 print:hidden">
      <Printer className="h-4 w-4" />
      {financeText[locale].print.button}
    </button>
  );
}
