import type { LockProviderId } from "../types";
import type { LockProvider } from "./base";
import { demoLockProvider } from "./demo";
import { nukiProvider } from "./nuki";
import { seamProvider } from "./seam";

export * from "./base";

export const LOCK_PROVIDERS: Record<LockProviderId, LockProvider> = {
  seam: seamProvider,
  nuki: nukiProvider,
  demo: demoLockProvider,
};
