import { handleApi } from "@/lib/api/router";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Åpent API for kunder. Alle kall er beskrevet i src/lib/api/routes.ts, og for kunder på /utviklere. */
async function handle(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return handleApi(req, (await params).path);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
