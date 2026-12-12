import { NextResponse } from "next/server";
import { UnauthorizedError } from "@/lib/payments/auth";
import { CabinError } from "@/lib/cabin/service";
import { IdentityError } from "@/lib/identity/service";
import { LockError } from "@/lib/locks/service";
import { LockProviderError } from "@/lib/locks/providers";
import { StaffError } from "@/lib/staff/service";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleOpsError(err: unknown) {
  if (err instanceof LockError || err instanceof IdentityError || err instanceof CabinError || err instanceof StaffError || err instanceof UnauthorizedError) {
    return json({ error: err.message }, err.status);
  }
  if (err instanceof LockProviderError) {
    console.error("[lås]", err.status, JSON.stringify(err.body ?? null));
    return json({ error: `Låsleverandøren svarte med en feil: ${err.message}` }, 502);
  }
  console.error(err);
  return json({ error: "Noe gikk galt" }, 500);
}

export async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new LockError("Ugyldig JSON");
  }
}
