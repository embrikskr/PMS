import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { allowedAppPath, homePath } from "@/lib/permissions";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./env";
import { decodeRoleCookie, encodeRoleCookie, pickActiveRole, ROLE_COOKIE, ROLE_COOKIE_TTL_SECONDS, roleCookieSecret, type MembershipRow } from "./role-cache";

const PROTECTED_PREFIXES = ["/app", "/kom-i-gang"];
const AUTH_PAGES = ["/logg-inn", "/registrer", "/glemt-passord"];

function matches(path: string, prefixes: string[]) {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Fornyer Supabase-sesjonen, beskytter /app/** og sender begrensede roller til sidene de har lov til. */
export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Uten Supabase-oppsett (lokal demo) slipper vi alt gjennom, så dashboardet kan vises med demodata.
  if (!isSupabaseConfigured) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Viktig: ingen kode mellom createServerClient og getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const redirect = (to: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    Object.entries(params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user && matches(path, PROTECTED_PREFIXES)) {
    return redirect("/logg-inn", { neste: path + request.nextUrl.search });
  }
  if (user && matches(path, AUTH_PAGES)) {
    return redirect("/app");
  }

  // Rutevakt per rolle. Rollen leses fra en signert cookie (5 min), ellers ett oppslag mot databasen.
  // Feiler oppslaget slipper vi gjennom: sidene henter data med RLS og viser uansett ikke mer enn lov.
  if (user && matches(path, ["/app"])) {
    const secret = roleCookieSecret();
    const preferredOrg = request.cookies.get("fj_org")?.value ?? null;
    let active = secret
      ? await decodeRoleCookie(request.cookies.get(ROLE_COOKIE)?.value, secret, { userId: user.id, preferredOrg })
      : null;
    if (!active) {
      const [members, profile] = await Promise.all([
        supabase.from("organization_members").select("organization_id, role").eq("user_id", user.id).order("created_at"),
        preferredOrg
          ? Promise.resolve({ data: null })
          : supabase.from("profiles").select("default_organization_id").eq("id", user.id).maybeSingle(),
      ]);
      if (!members.error) {
        const defaultOrg = (profile.data as { default_organization_id: string | null } | null)?.default_organization_id;
        active = pickActiveRole((members.data ?? []) as MembershipRow[], preferredOrg, defaultOrg);
        if (active && secret) {
          response.cookies.set(ROLE_COOKIE, await encodeRoleCookie(user.id, active, secret), {
            httpOnly: true,
            sameSite: "lax",
            secure: request.nextUrl.protocol === "https:",
            path: "/",
            maxAge: ROLE_COOKIE_TTL_SECONDS,
          });
        }
      }
    }
    // Uten medlemskap sender layouten videre til /kom-i-gang.
    if (active && !allowedAppPath(active.role, path)) {
      return redirect(homePath(active.role));
    }
  }
  return response;
}
