"use client";
import { useAppT } from "@/components/app/AppI18n";
import { shellText } from "@/i18n/messages/app/shell";

/** Rolig skjelett mens en dashbordside laster. */
export default function Loading() {
  const t = shellText[useAppT().locale];
  const bar = "animate-pulse rounded-lg bg-sand-200/70";
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t.loading}</span>
      <div className={`${bar} mb-6 h-8 w-56`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-sand-200 bg-white p-4">
            <div className={`${bar} h-3 w-20`} />
            <div className={`${bar} mt-3 h-6 w-28`} />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-2xl border border-sand-200 bg-white p-5">
        <div className={`${bar} h-4 w-40`} />
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={`${bar} h-9 w-9 rounded-full`} />
              <div className={`${bar} h-3 flex-1`} />
              <div className={`${bar} h-3 w-24`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
