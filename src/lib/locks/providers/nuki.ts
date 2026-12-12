/**
 * Nuki Web API (https://api.nuki.io): Keypad-koder (auth type 13) med tidsvindu.
 * Regler: 6 sifre 1–9, kan ikke starte med 12, unik per lås, navn maks 20 tegn.
 * PUT /smartlock/{id}/auth svarer 204 uten id, så vi slår opp autorisasjonen etterpå på navn.
 *
 * Miljø: NUKI_API_TOKEN (API-token fra web.nuki.io). Uten token brukes demo.
 */
import { LockProviderError, type CodeRequest, type CodeResult, type ExternalLock, type LockProvider } from "./base";

const BASE = process.env.NUKI_API_URL || "https://api.nuki.io";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = process.env.NUKI_API_TOKEN;
  if (!token) throw new LockProviderError("Nuki er ikke satt opp (NUKI_API_TOKEN mangler)", 503);
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new LockProviderError(data?.detailMessage ?? `Nuki svarte ${res.status}`, res.status, data);
  return data as T;
}

interface NukiLock {
  smartlockId: number;
  name: string;
  serverState?: number; // 0 = online
  state?: { batteryCritical?: boolean; batteryCharge?: number };
}

interface NukiAuth {
  id: string;
  name: string;
  type: number;
  code?: number;
}

export function nukiAuthBody(req: CodeRequest) {
  if (!req.code) throw new LockProviderError("Nuki trenger en kode", 400);
  return {
    name: req.name.slice(0, 20),
    type: 13, // Keypad-kode
    code: Number(req.code),
    allowedFromDate: req.startsAt.toISOString(),
    allowedUntilDate: req.endsAt.toISOString(),
    allowedWeekDays: 127,
    allowedFromTime: 0,
    allowedUntilTime: 0,
  };
}

export const nukiProvider: LockProvider = {
  id: "nuki",
  configured: () => Boolean(process.env.NUKI_API_TOKEN),
  async listLocks(): Promise<ExternalLock[]> {
    const locks = await call<NukiLock[]>("GET", "/smartlock");
    return locks.map((l) => ({
      externalId: String(l.smartlockId),
      name: l.name,
      brand: "nuki",
      online: (l.serverState ?? 0) === 0,
      battery: typeof l.state?.batteryCharge === "number" ? l.state.batteryCharge / 100 : l.state?.batteryCritical ? 0.1 : null,
      offlineCodes: false,
    }));
  },
  async createCode(lockId: string, req: CodeRequest): Promise<CodeResult> {
    const body = nukiAuthBody(req);
    await call("PUT", `/smartlock/${lockId}/auth`, body);
    const auths = await call<NukiAuth[]>("GET", `/smartlock/${lockId}/auth?types=13`);
    const match = auths.find((a) => a.type === 13 && a.name === body.name && (a.code === undefined || a.code === body.code));
    // Nuki legger koden i kø til låsen er online; uten treff har den ikke kommet fram ennå.
    return { externalId: match?.id ?? `pending:${body.name}`, code: req.code!, status: match ? "active" : "setting" };
  },
  async updateCode(lockId: string, authId: string, req: CodeRequest): Promise<CodeResult> {
    if (authId.startsWith("pending:")) return this.createCode(lockId, req);
    await call("POST", `/smartlock/${lockId}/auth/${authId}`, nukiAuthBody(req));
    return { externalId: authId, code: req.code!, status: "active" };
  },
  async deleteCode(lockId: string, authId: string) {
    if (authId.startsWith("pending:")) {
      const name = authId.slice("pending:".length);
      const auths = await call<NukiAuth[]>("GET", `/smartlock/${lockId}/auth?types=13`);
      const match = auths.find((a) => a.name === name);
      if (!match) return;
      authId = match.id;
    }
    try {
      await call("DELETE", `/smartlock/${lockId}/auth/${authId}`);
    } catch (e) {
      if (e instanceof LockProviderError && e.status === 404) return;
      throw e;
    }
  },
};
