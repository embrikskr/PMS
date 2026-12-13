"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Lar innholdet på nettsiden gli rolig inn når man blar ned. Gjelder blokkene
 * i hver seksjon under første skjermbilde; det som alt er synlig røres ikke,
 * så siden blinker ikke ved lasting. Uten JavaScript eller med «redusert
 * bevegelse» vises alt som vanlig.
 */
export function ScrollReveal() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const blocks = Array.from(document.querySelectorAll<HTMLElement>("main section > div > *, main section > div > ul > li, main section > div > ol > li"));
    const fold = window.innerHeight * 0.9;
    const targets = blocks.filter((el) => el.getBoundingClientRect().top > fold && !el.closest("[data-no-reveal]"));
    if (!targets.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    for (const el of targets) {
      const index = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      el.style.setProperty("--reveal-delay", `${Math.min(index, 5) * 80}ms`);
      el.classList.add("reveal");
      io.observe(el);
    }
    return () => {
      io.disconnect();
      for (const el of targets) {
        el.classList.remove("reveal", "is-in");
        el.style.removeProperty("--reveal-delay");
      }
    };
  }, [pathname]);
  return null;
}
