"use client";

/** Åpner nettleserens utskriftsdialog, der dokumentet kan lagres som PDF. */
export function PrintButton({ label = "Skriv ut eller lagre som PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="legal-no-print inline-flex h-10 cursor-pointer items-center rounded-full bg-white px-5 text-sm font-medium text-fjord-800 ring-1 ring-sand-300 hover:bg-sand-50"
    >
      {label}
    </button>
  );
}
