"use client";
import { useRouter } from "next/navigation";

export function WithdrawButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      className="cursor-pointer text-xs text-muted hover:text-rose-700"
      onClick={async () => {
        await fetch(`/api/admin/offers/${id}/withdraw`, { method: "POST" });
        router.refresh();
      }}
    >
      Trekk
    </button>
  );
}
