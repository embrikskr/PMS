/**
 * Underdomener vi holder av til eget bruk. En organisasjon kan ikke ha en av disse som slug,
 * og de rutes aldri til en vertsnettside. Ren fil uten avhengigheter (brukes også i middleware).
 */
export const RESERVED_SLUGS: readonly string[] = [
  "www", "app", "api", "admin", "mail", "email", "smtp", "imap", "pop", "ftp", "ns", "ns1", "ns2", "mx",
  "book", "booking", "betal", "pay", "sites", "site", "s", "static", "assets", "cdn", "img", "images", "media",
  "auth", "login", "logg-inn", "signup", "registrer", "konto", "account", "dashboard", "status", "help", "hjelp",
  "support", "kundeservice", "docs", "blog", "blogg", "dev", "test", "staging", "demo", "preview", "internal",
  "root", "system", "security", "abuse", "postmaster", "webmaster", "hostmaster", "noreply", "no-reply",
  "fjordly", "northguest", "los", "partner", "partnere", "eier", "guide", "verifiser", "tillegg", "renhold", "webhooks",
];

const set = new Set(RESERVED_SLUGS);

export function isReservedSlug(slug: string): boolean {
  return set.has(slug.trim().toLowerCase());
}
