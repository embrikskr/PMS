"use client";
import { Printer } from "lucide-react";
import { useAppT } from "@/components/app/AppI18n";
import { paymentsText } from "@/i18n/messages/app/payments";

export function PrintButton() {
  const { locale } = useAppT();
  return (
    <button onClick={() => window.print()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">
      <Printer className="h-4 w-4" /> {paymentsText[locale].invoice.print}
    </button>
  );
}
