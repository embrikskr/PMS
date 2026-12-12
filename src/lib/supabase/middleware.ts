import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "./env";

const PROTECTED_PREFIXES = ["/app", "/kom-i-gang"];
const AUTH_PAGES = ["/logg-inn", "/registrer", "/glemt-passord"];

function matches(path: string, prefixes: string[]) {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Fornyer Supabase-sesjonen og beskytter /app/**. */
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
  return response;
}
