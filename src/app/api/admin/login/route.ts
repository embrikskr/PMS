import { NextResponse } from "next/server";
import { adminTokenMatches } from "@/lib/billing/admin";
import { rateLimited } from "@/lib/server/rate-limit";

/** Logger inn plattformadmin: riktig FJORDLY_ADMIN_TOKEN gir informasjonskapselen fj_admin (12 timer). */
export async function POST(req: Request) {
  // Brems gjetting av tokenet.
  const limited = rateLimited(req, { bucket: "admin.login", limit: 10, windowMs: 10 * 60_000 });
  if (limited) return limited;
  const form = await req.formData().catch(() => null);
  const token = String(form?.get("token") ?? "");
  const url = new URL("/admin/tilbud", req.url);
  if (!adminTokenMatches(token)) {
    url.pathname = "/admin/logg-inn";
    url.searchParams.set("feil", "1");
    return NextResponse.redirect(url, 303);
  }
  const res = NextResponse.redirect(url, 303);
  res.cookies.set("fj_admin", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 12 });
  return res;
}
