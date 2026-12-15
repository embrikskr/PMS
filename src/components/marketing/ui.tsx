import Image from "next/image";
import { LocalLink } from "./LocalLink";
import clsx from "clsx";
import { ArrowRight, Sparkles } from "lucide-react";
import { photos, type PhotoKey } from "@/lib/marketing/images";

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx("mx-auto w-full max-w-7xl px-5 sm:px-8", className)}>{children}</div>;
}

type ButtonProps = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "light";
  size?: "md" | "lg";
  className?: string;
  arrow?: boolean;
};

export function Button({ href, children, variant = "primary", size = "md", className, arrow }: ButtonProps) {
  return (
    <LocalLink
      href={href}
      className={clsx(
        "group inline-flex items-center justify-center gap-2 rounded-lg font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sol-400",
        size === "lg" ? "px-6 py-3.5 text-base" : "px-4.5 py-2.5 text-sm",
        variant === "primary" && "bg-fjord-800 text-white shadow-sm hover:bg-fjord-700",
        variant === "secondary" && "border border-fjord-800/15 bg-white text-fjord-800 hover:border-fjord-800/30 hover:bg-sand-100",
        variant === "ghost" && "text-fjord-800 hover:bg-fjord-50",
        variant === "light" && "bg-white text-fjord-950 hover:bg-fjord-100",
        className,
      )}
    >
      {children}
      {arrow && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />}
    </LocalLink>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={clsx("flex items-center gap-2 text-sm font-medium text-fjord-900", className)}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {/* AI-assistenten får stjerneikonet foran navnet, så det er tydelig at det er AI. */}
      {typeof children === "string" && children.includes("Polaris AI") && <Sparkles className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden />}
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  text,
  align = "left",
  className,
  tone = "dark",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  text?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
  tone?: "dark" | "light";
}) {
  return (
    <div className={clsx("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow className={clsx(tone === "light" && "text-sol-300")}>{eyebrow}</Eyebrow>}
      <h2
        className={clsx(
          "mt-4 font-display text-3xl font-semibold leading-[1.1] tracking-tight text-balance sm:text-5xl",
          tone === "dark" ? "text-fjord-900" : "text-white",
        )}
      >
        {title}
      </h2>
      {text && (
        <p className={clsx("mt-5 text-lg leading-relaxed text-pretty", tone === "dark" ? "text-muted" : "text-fjord-100")}>{text}</p>
      )}
    </div>
  );
}

export function Photo({
  name,
  className,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority,
  rounded = true,
}: {
  name: PhotoKey;
  className?: string;
  sizes?: string;
  priority?: boolean;
  rounded?: boolean;
}) {
  const p = photos[name];
  return (
    <div className={clsx("relative overflow-hidden bg-fjord-100", rounded && "rounded-lg", className)}>
      <Image src={p.src} alt={p.alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  text,
  children,
  photo,
}: {
  eyebrow: string;
  title: React.ReactNode;
  text?: React.ReactNode;
  children?: React.ReactNode;
  photo?: PhotoKey;
}) {
  return (
    <section className="relative overflow-hidden border-b border-fjord-800/5 bg-sand-100">
      <div className="topo-lines pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <Container className={clsx("relative grid gap-12 py-16 sm:py-24", photo && "lg:grid-cols-[1.1fr_0.9fr] lg:items-center")}>
        <div className={clsx(!photo && "mx-auto max-w-3xl text-center")}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-tight text-balance text-fjord-900 sm:text-6xl">
            {title}
          </h1>
          {text && <p className="mt-6 text-lg leading-relaxed text-pretty text-muted sm:text-xl">{text}</p>}
          {children && <div className={clsx("mt-8 flex flex-wrap gap-3", !photo && "justify-center")}>{children}</div>}
        </div>
        {photo && <Photo name={photo} priority className="aspect-[4/3]" />}
      </Container>
    </section>
  );
}
