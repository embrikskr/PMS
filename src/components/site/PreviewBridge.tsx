"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** I forhåndsvisningen i byggeren: last siden på nytt når utkastet er lagret. */
export function PreviewBridge() {
  const router = useRouter();
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data === "fj-site-refresh") router.refresh();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);
  return null;
}
