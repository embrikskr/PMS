/**
 * Northguest-eieren: e-poster i OWNER_EMAILS (kommaseparert, bare i miljøet, aldri i koden).
 * Brukes til å slippe eieren inn i /admin med vanlig konto, og til å la eieren lage en bedrift
 * selv om registreringen er stengt.
 */
export function ownerEmails(env: string | undefined = process.env.OWNER_EMAILS): string[] {
  return (env ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isOwnerEmail(email: string | null | undefined, env?: string): boolean {
  if (!email) return false;
  return ownerEmails(env).includes(email.trim().toLowerCase());
}
