/**
 * Seam (https://docs.seam.co): ett API for Yale, igloohome, Nuki, August, Schlage, TTLock m.fl.
 * Smoobu bruker Seam for sine låsintegrasjoner. Utleier kobler låskontoen sin via Seam Connect,
 * og vi lager tidsbegrensede koder med /access_codes/create.
 *
 * Miljø: SEAM_API_KEY (workspace-nøkkel). Uten nøkkel brukes demo.
 */
import type { LockBrand } from "../types";
import { LockProviderError, type CodeRequest, type CodeResult, type ExternalLock, type LockProvider } from "./base";

const BASE = process.env.SEAM_API_URL || "https://connect.getseam.com";

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const key = process.env.SEAM_API_KEY;
  if (!key) throw new LockProviderError("Seam er ikke satt opp (SEAM_API_KEY mangler)", 503);
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new LockProviderError(data?.error?.message ?? `Seam svarte ${res.status}`, res.status, data);
  return data;
}

interface SeamDevice {
  device_id: string;
  device_type: string;
  properties: { name?: string; online?: boolean; battery_level?: number; manufacturer?: string };
  can_program_offline_access_codes?: boolean;
  can_program_online_access_codes?: boolean;
}

interface SeamAccessCode {
  access_code_id: string;
  code: string | null;
  pending_mutations?: unknown[];
  is_scheduled_on_device?: boolean;
  errors?: { message: string }[];
}

export function brandFromSeam(deviceType: string, manufacturer?: string): LockBrand {
  const s = `${deviceType} ${manufacturer ?? ""}`.toLowerCase();
  for (const b of ["nuki", "yale", "igloohome", "august", "schlage", "ttlock"] as const) if (s.includes(b)) return b;
  if (s.includes("glue")) return "glue";
  if (s.includes("dana")) return "danalock";
  return "other";
}

function toResult(ac: SeamAccessCode): CodeResult {
  if (ac.errors?.length) throw new LockProviderError(ac.errors[0].message, 502, ac);
  return {
    externalId: ac.access_code_id,
    code: ac.code ?? "",
    status: ac.pending_mutations && ac.pending_mutations.length > 0 ? "setting" : "active",
  };
}

export const seamProvider: LockProvider = {
  id: "seam",
  configured: () => Boolean(process.env.SEAM_API_KEY),
  async listLocks(): Promise<ExternalLock[]> {
    const { devices } = await call<{ devices: SeamDevice[] }>("/devices/list", {});
    return devices
      .filter((d) => d.can_program_online_access_codes || d.can_program_offline_access_codes || d.device_type.endsWith("_lock"))
      .map((d) => ({
        externalId: d.device_id,
        name: d.properties.name ?? d.device_type,
        brand: brandFromSeam(d.device_type, d.properties.manufacturer),
        online: d.properties.online ?? false,
        battery: typeof d.properties.battery_level === "number" ? d.properties.battery_level : null,
        offlineCodes: Boolean(d.can_program_offline_access_codes && !d.can_program_online_access_codes),
      }));
  },
  async createCode(deviceId: string, req: CodeRequest) {
    const { access_code } = await call<{ access_code: SeamAccessCode }>("/access_codes/create", {
      device_id: deviceId,
      name: req.name,
      starts_at: req.startsAt.toISOString(),
      ends_at: req.endsAt.toISOString(),
      ...(req.code ? { code: req.code } : { is_offline_access_code: true, max_time_rounding: "1h" }),
    });
    return toResult(access_code);
  },
  async updateCode(_deviceId: string, codeId: string, req: CodeRequest) {
    await call("/access_codes/update", {
      access_code_id: codeId,
      name: req.name,
      starts_at: req.startsAt.toISOString(),
      ends_at: req.endsAt.toISOString(),
      ...(req.code ? { code: req.code } : {}),
    });
    const { access_code } = await call<{ access_code: SeamAccessCode }>("/access_codes/get", { access_code_id: codeId });
    return toResult(access_code);
  },
  async deleteCode(_deviceId: string, codeId: string) {
    try {
      await call("/access_codes/delete", { access_code_id: codeId });
    } catch (e) {
      if (e instanceof LockProviderError && e.status === 404) return; // allerede borte
      throw e;
    }
  },
};
