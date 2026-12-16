import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { ownerEmails } from "@/lib/admin/owner";
import { adminOpenLocally, requirePlatformAdmin } from "@/lib/billing/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Logg inn" };

/** Innlogging til admin: vanlig konto med e-post i OWNER_EMAILS, eller FJORDLY_ADMIN_TOKEN som reserve. */
export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ feil?: string; token?: string }> }) {
  const ok = await requirePlatformAdmin().then(
    () => true,
    () => false,
  );
  if (ok || adminOpenLocally()) redirect("/admin");
  const sp = await searchParams;
  const user = await getUser().catch(() => null);
  const hasOwners = ownerEmails().length > 0;
  const tokenConfigured = (process.env.FJORDLY_ADMIN_TOKEN ?? "").length >= 24;
  const showToken = tokenConfigured && (sp.token !== undefined || sp.feil || !hasOwners);

  return (
    <div className="mx-auto mt-10 max-w-sm rounded-lg border border-sand-200 bg-white p-6">
      <h1 className="text-xl font-semibold text-fjord-900">Admin</h1>
      {user ? (
        <p className="mt-3 text-sm text-muted">
          Du er logget inn som {user.email}, men den kontoen har ikke tilgang til admin.
          {!hasOwners && " Legg e-posten din i OWNER_EMAILS i Vercel."}
        </p>
      ) : hasOwners ? (
        <Link href="/logg-inn?neste=/admin" className="mt-4 flex h-9 w-full items-center justify-center rounded-md bg-fjord-800 text-sm font-medium text-white hover:bg-fjord-700">
          Logg inn med kontoen din
        </Link>
      ) : (
        <p className="mt-3 text-sm text-muted">Legg e-posten din i OWNER_EMAILS i Vercel for å logge inn med vanlig konto.</p>
      )}
      {showToken ? (
        <form method="post" action="/api/admin/login" className="mt-5 space-y-3 border-t border-sand-200 pt-5">
          <label className="block text-sm font-medium">
            Admin-token
            <input type="password" name="token" required autoComplete="off" className="mt-1 w-full rounded-md border border-sand-300 px-3 py-2 text-sm" />
          </label>
          {sp.feil && <p className="rounded-md bg-rose-50 p-2 text-sm text-rose-700">Feil token.</p>}
          <button type="submit" className="h-9 w-full cursor-pointer rounded-md border border-sand-300 text-sm font-medium hover:bg-sand-50">
            Logg inn med token
          </button>
        </form>
      ) : (
        tokenConfigured && (
          <Link href="/admin/logg-inn?token" className="mt-4 block text-center text-xs text-muted hover:underline">
            Bruk admin-token i stedet
          </Link>
        )
      )}
    </div>
  );
}
