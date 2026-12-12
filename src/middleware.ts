import { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { siteRewrite } from "@/lib/site/host";

export async function middleware(request: NextRequest) {
  const site = siteRewrite(request);
  if (site) return site;
  if (request.headers.has("x-site-base")) {
    const h = new Headers(request.headers);
    h.delete("x-site-base");
    return updateSession(new NextRequest(request, { headers: h }));
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Alt unntatt statiske filer, bilder og offentlige API-webhooks.
    "/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
};

