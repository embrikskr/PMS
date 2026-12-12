"use client";
import { useEffect } from "react";
import { GUEST_LANG_COOKIE, type GuestLang } from "@/lib/guest-lang";

/** Husker språket fra ?lang= slik at booking og betaling (andre sider) fortsetter på samme språk. */
export function LangCookie({ lang }: { lang: GuestLang }) {
  useEffect(() => {
    document.cookie = `${GUEST_LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [lang]);
  return null;
}
