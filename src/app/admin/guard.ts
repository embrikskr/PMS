import "server-only";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/billing/admin";

/** For admin-sider: send til /admin/logg-inn hvis du ikke er Northguest-admin. */
export async function requireAdminPage() {
  try {
    return await requirePlatformAdmin();
  } catch {
    redirect("/admin/logg-inn");
  }
}
