"use client";
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-white px-3.5 text-sm font-medium ring-1 ring-sand-300 hover:bg-sand-100">
      <Printer className="h-4 w-4" /> Skriv ut / PDF
    </button>
  );
}
