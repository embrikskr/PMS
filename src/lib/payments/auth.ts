/**
 * Hvilken organisasjon gjelder forespørselen? Innloggingen bygges i en egen del av appen; til den
 * er koblet inn, brukes demo-organisasjonen lokalt. I produksjon avvises vertsendepunktene til
 * innloggingen er på plass, så refusjoner o.l. aldri er åpne.
 */
import { DEMO_ORG_ID } from "./store";

export class UnauthorizedError extends Error {
  status = 401;
}

export async function requireOrganizationId(): Promise<string> {
  const allowDemo = process.env.NODE_ENV !== "production" || process.env.FJORDLY_ALLOW_DEMO_AUTH === "on";
  // TODO(auth): hent organisasjon fra Supabase-sesjonen og sjekk can_manage(org).
  if (allowDemo) return DEMO_ORG_ID;
  throw new UnauthorizedError("Ikke innlogget");
}

/** For sider: sender til innlogging i stedet for å kaste. */
export async function requireOrganizationIdForPage(): Promise<string> {
  try {
    return await requireOrganizationId();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      const { redirect } = await import("next/navigation");
      redirect("/logg-inn");
    }
    throw err;
  }
}
