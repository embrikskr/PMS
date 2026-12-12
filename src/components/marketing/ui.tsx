import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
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
    <Link
      href={href}
      className={clsx(
        "group inline-flex items-center justify-center gap-2 rounded-md font-medium tracking-[-0.01em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sol-400",
        size === "lg" ? "h-12 px-5 text-[15px]" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-fjord-900 text-white hover:bg-fjord-700",
        variant === "secondary" && "border border-fjord-900/15 bg-transparent text-fjord-900 hover:border-fjord-900/40",
        variant === "ghost" && "px-2 text-fjord-900 underline decoration-fjord-900/25 underline-offset-4 hover:decoration-fjord-900",
        variant === "light" && "bg-sand-50 text-fjord-950 hover:bg-white",
        className,
      )}
    >
      {children}
      {arrow && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />}
    </Link>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={clsx("font-mono text-[12px] font-medium tracking-[0.08em] text-fjord-500 uppercase", className)}>{children}</p>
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
      {eyebrow && <Eyebrow className={clsx(tone === "light" && "text-fjord-300")}>{eyebrow}</Eyebrow>}
      <h2
        className={clsx(
          "mt-4 font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-[3.25rem]",
          tone === "dark" ? "text-fjord-900" : "text-white",
        )}
      >
        {title}
      </h2>
      {text && (
        <p className={clsx("mt-5 text-lg leading-relaxed text-pretty", tone === "dark" ? "text-muted" : "text-fjord-200")}>{text}</p>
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
    <div className={clsx("relative overflow-hidden bg-fjord-100", rounded && "rounded-md", className)}>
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
    <section className="relative overflow-hidden border-b border-fjord-900/10">
      <Container className={clsx("relative grid gap-12 pt-16 pb-16 sm:pt-24 sm:pb-20", photo && "lg:grid-cols-[1.1fr_0.9fr] lg:items-end")}>
        <div className={clsx(!photo && "max-w-4xl")}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-5 font-display text-4xl leading-[1.0] font-semibold tracking-[-0.04em] text-balance text-fjord-900 sm:text-[4.25rem]">
            {title}
          </h1>
          {text && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-muted">{text}</p>}
          {children && <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>}
        </div>
        {photo && <Photo name={photo} priority className="aspect-[4/3]" />}
      </Container>
    </section>
  );
}
