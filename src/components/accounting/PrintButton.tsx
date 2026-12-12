"use client";
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-fjord-800 px-3.5 text-sm font-medium text-white hover:bg-fjord-700 print:hidden">
      <Printer className="h-4 w-4" />
      Skriv ut / lagre som PDF
    </button>
  );
}
