import type { LockBrand, LockProviderId } from "../types";

export interface ExternalLock {
  externalId: string;
  name: string;
  brand: LockBrand;
  online: boolean;
  battery: number | null;
  offlineCodes: boolean;
}

export interface CodeRequest {
  code: string | null; // null = låsen/leverandøren velger (offline-koder)
  name: string;
  startsAt: Date;
  endsAt: Date;
}

export interface CodeResult {
  externalId: string;
  code: string;
  /** "setting" hvis låsen ikke har bekreftet ennå (Seam pending_mutations). */
  status: "setting" | "active";
}

export interface LockProvider {
  id: LockProviderId;
  configured(): boolean;
  listLocks(): Promise<ExternalLock[]>;
  createCode(externalLockId: string, req: CodeRequest): Promise<CodeResult>;
  updateCode(externalLockId: string, externalCodeId: string, req: CodeRequest): Promise<CodeResult>;
  deleteCode(externalLockId: string, externalCodeId: string): Promise<void>;
}

export class LockProviderError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message);
  }
}

