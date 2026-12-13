/** Demo-lås: lagrer kodene i minnet, så hele flyten kan prøves uten ekte låser eller nøkler. */
import { randomUUID } from "node:crypto";
import type { CodeRequest, ExternalLock, LockProvider } from "./base";

const g = globalThis as unknown as { __fjordlyDemoLockCodes?: Map<string, CodeRequest & { lock: string }> };
const codes = () => (g.__fjordlyDemoLockCodes ??= new Map());

export const DEMO_EXTERNAL_LOCKS: ExternalLock[] = [
  { externalId: "demo-nuki-fjordhytta", name: "Fjord Cabin hoveddør", brand: "nuki", online: true, battery: 0.82, offlineCodes: false },
  { externalId: "demo-igloo-bergen", name: "Harbour Flat inngang", brand: "igloohome", online: false, battery: 0.64, offlineCodes: true },
  { externalId: "demo-nuki-trysil", name: "Alpine Chalet", brand: "nuki", online: true, battery: 0.21, offlineCodes: false },
  { externalId: "demo-yale-reine", name: "Sea Cabin Lofoten", brand: "yale", online: true, battery: 0.93, offlineCodes: false },
  { externalId: "demo-nuki-tromso", name: "Tromsø lodge", brand: "nuki", online: true, battery: 0.55, offlineCodes: false },
  { externalId: "demo-nuki-oyer", name: "Øyer hytte", brand: "nuki", online: true, battery: 0.12, offlineCodes: false },
  { externalId: "demo-glue-stockholm", name: "Old Town port", brand: "glue", online: true, battery: 0.71, offlineCodes: false },
];

export const demoLockProvider: LockProvider = {
  id: "demo",
  configured: () => true,
  async listLocks() {
    return DEMO_EXTERNAL_LOCKS;
  },
  async createCode(lock, req) {
    const id = `demo-code-${randomUUID()}`;
    // Offline-låser (igloohome algoPIN) lager koden selv: 8–9 sifre fra låsens algoritme.
    const code = req.code ?? String(10000000 + Math.floor(Math.random() * 89999999));
    codes().set(id, { ...req, code, lock });
    return { externalId: id, code, status: "active" };
  },
  async updateCode(lock, id, req) {
    const prev = codes().get(id);
    const code = req.code ?? prev?.code ?? "";
    codes().set(id, { ...req, code, lock });
    return { externalId: id, code, status: "active" };
  },
  async deleteCode(_lock, id) {
    codes().delete(id);
  },
};
