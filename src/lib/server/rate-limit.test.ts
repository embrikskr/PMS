import { beforeEach, describe, expect, it } from "vitest";
import { allowRequest, clientIp, rateLimited, resetRateLimits } from "./rate-limit";

describe("rate-limit", () => {
  beforeEach(() => resetRateLimits());

  it("slipper gjennom opp til grensen og åpner igjen etter vinduet", () => {
    const rule = { bucket: "t", limit: 3, windowMs: 1000 };
    expect([1, 2, 3].map((i) => allowRequest("1.2.3.4", rule, i))).toEqual([true, true, true]);
    expect(allowRequest("1.2.3.4", rule, 10)).toBe(false);
    expect(allowRequest("1.2.3.4", rule, 1500)).toBe(true);
  });

  it("teller per IP og per rute", () => {
    const a = { bucket: "a", limit: 1, windowMs: 1000 };
    const b = { bucket: "b", limit: 1, windowMs: 1000 };
    expect(allowRequest("1.1.1.1", a, 0)).toBe(true);
    expect(allowRequest("2.2.2.2", a, 0)).toBe(true);
    expect(allowRequest("1.1.1.1", b, 0)).toBe(true);
    expect(allowRequest("1.1.1.1", a, 1)).toBe(false);
  });

  it("svarer 429 med Retry-After", async () => {
    const rule = { bucket: "r", limit: 1, windowMs: 60_000 };
    const req = new Request("https://x.test/", { headers: { "x-forwarded-for": "9.9.9.9, 10.0.0.1" } });
    expect(clientIp(req)).toBe("9.9.9.9");
    expect(rateLimited(req, rule)).toBeNull();
    const res = rateLimited(req, rule);
    expect(res?.status).toBe(429);
    expect(res?.headers.get("Retry-After")).toBe("60");
  });
});
