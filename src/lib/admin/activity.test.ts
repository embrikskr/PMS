import { describe, expect, it } from "vitest";
import { buildActivity } from "./activity";
import type { Lead } from "@/lib/leads/store";
import type { CustomerRow } from "./customers";

const now = Date.parse("2026-12-16T12:00:00Z");
const lead = (createdAt: string): Lead =>
  ({ id: "l1", kind: "tilgang", name: "Kari", email: "k@x.no", company: "Hytter AS", units: 4, createdAt, meta: {}, status: "new", note: null }) as unknown as Lead;

describe("aktivitet", () => {
  it("tar med nye forespørsler, kunder og innlogginger, nyeste først", () => {
    const c = { id: "c1", name: "Bergen Stays", createdAt: "2026-12-15T10:00:00Z", ownerEmail: "a@b.no", members: [{ userId: "u", email: "a@b.no", name: null, role: "owner", lastSignInAt: "2026-12-16T09:00:00Z", confirmed: true }] } as unknown as CustomerRow;
    const items = buildActivity([lead("2026-12-16T08:00:00Z")], [c], 14, now);
    expect(items.map((i) => i.kind)).toEqual(["login", "lead", "customer"]);
    expect(items[1].text).toBe("Kari (Hytter AS) vil bli kunde");
  });
  it("hopper over det som er eldre enn perioden", () => {
    expect(buildActivity([lead("2026-11-01T08:00:00Z")], [], 14, now)).toEqual([]);
  });
});
