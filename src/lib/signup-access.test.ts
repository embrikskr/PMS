import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { accessTokenAllows, createAccessToken, readAccessToken } from "./signup-access";

describe("registreringslenker", () => {
  beforeEach(() => {
    process.env.SIGNUP_LINK_SECRET = "en-hemmelighet-som-er-lang-nok-123";
  });
  afterEach(() => {
    delete process.env.SIGNUP_LINK_SECRET;
    delete process.env.FJORDLY_ADMIN_TOKEN;
  });

  it("gjelder bare e-postadressen den ble laget for", () => {
    const t = createAccessToken("Kari@Example.com ")!;
    expect(readAccessToken(t)).toEqual({ email: "kari@example.com" });
    expect(accessTokenAllows(t, "kari@example.com")).toBe(true);
    expect(accessTokenAllows(t, "ola@example.com")).toBe(false);
  });

  it("utløper og tåler ikke endringer", () => {
    const now = Date.now();
    const t = createAccessToken("kari@example.com", now, 14)!;
    expect(readAccessToken(t, now + 15 * 86_400_000)).toBeNull();
    const [p, m] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ e: "ola@example.com", x: now + 86_400_000 })).toString("base64url");
    expect(readAccessToken(`${forged}.${m}`)).toBeNull();
    expect(readAccessToken(`${p}.${m.slice(0, -2)}xx`)).toBeNull();
    expect(readAccessToken("tull")).toBeNull();
  });

  it("lager ingen lenker uten hemmelighet", () => {
    delete process.env.SIGNUP_LINK_SECRET;
    expect(createAccessToken("kari@example.com")).toBeNull();
    expect(readAccessToken("a.b")).toBeNull();
  });
});
