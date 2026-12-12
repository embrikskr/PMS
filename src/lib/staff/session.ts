/** Sesjon og språk for vaskeappen, lest fra cookies. Bare for serverkomponenter og ruter. */
import { cookies } from "next/headers";
import { pickStaffLang, STAFF_LANG_COOKIE, type StaffLang } from "./i18n";
import { STAFF_COOKIE, staffSession, type StaffSession } from "./service";

export async function currentStaff(): Promise<{ session: StaffSession | null; lang: StaffLang }> {
  const jar = await cookies();
  const session = await staffSession(jar.get(STAFF_COOKIE)?.value);
  // Vaskerens lagrede språk gjelder når vi vet hvem det er; ellers cookien.
  return { session, lang: pickStaffLang(session?.lang, jar.get(STAFF_LANG_COOKIE)?.value) };
}
