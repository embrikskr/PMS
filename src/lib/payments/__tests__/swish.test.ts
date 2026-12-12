import { describe, expect, it } from "vitest";
import { snapshotFromSwish, checkoutOptions } from "../providers";
import { swishAmount, swishAppUrl, swishInstructionId, swishMessage, swishPhone, swishCallbackIdentifier } from "../swish";
import type { PaymentAccount } from "../types";

describe("Swish", () => {
  it("lager instructionUUID på 32 store heks-tegn", () => {
    expect(swishInstructionId()).toMatch(/^[0-9A-F]{32}$/);
  });
  it("formaterer beløp, melding og telefon", () => {
    expect(swishAmount(129900)).toBe("1299.00");
    expect(swishAmount(5)).toBe("0.05");
    expect(swishMessage("Stuga i Åre – 3 nätter <3 #fin hytte med utsikt over fjällen och sjön")).toHaveLength(50);
    expect(swishMessage("Hej <b>du</b>")).toBe("Hej b du b");
    expect(swishPhone("070-123 45 67")).toBe("46701234567");
    expect(swishPhone("+46 70 123 45 67")).toBe("46701234567");
    expect(swishPhone("+47 900 00 001")).toBeNull();
  });
  it("åpner appen med token og retur-URL", () => {
    expect(swishAppUrl("abc", "https://x/kvittering?ref=1")).toBe("swish://paymentrequest?token=abc&callbackurl=https%3A%2F%2Fx%2Fkvittering%3Fref%3D1");
  });
  it("callbackIdentifier er stabil og 32 tegn med hemmelighet", () => {
    const a = swishCallbackIdentifier("ABC", "hemmelig");
    expect(a).toHaveLength(32);
    expect(a).toBe(swishCallbackIdentifier("ABC", "hemmelig"));
  });
  it("oversetter status", () => {
    expect(snapshotFromSwish({ status: "PAID" }, 1000, 0)).toMatchObject({ status: "paid", capturedAmount: 1000 });
    expect(snapshotFromSwish({ status: "PAID" }, 1000, 400)).toMatchObject({ status: "partially_refunded" });
    expect(snapshotFromSwish({ status: "CREATED" }, 1000, 0).status).toBe("pending");
    expect(snapshotFromSwish({ status: "DECLINED" }, 1000, 0).status).toBe("cancelled");
    expect(snapshotFromSwish({ status: "ERROR" }, 1000, 0).status).toBe("failed");
  });
  it("viser Swish (og ikke Vipps) for SEK i demo", () => {
    const acc = { organizationId: "o" } as PaymentAccount;
    expect(checkoutOptions(acc, "SEK", true).map((o) => o.choice)).toEqual(["swish", "stripe"]);
    expect(checkoutOptions(acc, "NOK", true).map((o) => o.choice)).toEqual(["vipps", "stripe"]);
  });
});

describe("checkoutOptions uten mobilbetaling", () => {
  it("viser bare kort når Vipps og Swish er slått av", () => {
    const acc = { organizationId: "o" } as PaymentAccount;
    expect(checkoutOptions(acc, "SEK", false).map((o) => o.choice)).toEqual(["stripe"]);
    expect(checkoutOptions(acc, "NOK", false).map((o) => o.choice)).toEqual(["stripe"]);
  });
});

describe("checkoutOptions uten Stripe i ekte drift", () => {
  it("gir ingen simulert betaling når demo ikke er lov", async () => {
    const { vi } = await import("vitest");
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    vi.stubEnv("FJORDLY_ALLOW_DEMO_AUTH", "");
    try {
      const providers = await import("../providers");
      const config = await import("../config");
      expect(config.simulatedPaymentsAllowed()).toBe(false);
      expect(providers.checkoutOptions({ organizationId: "o" } as never, "NOK", false)).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
