import { describe, expect, it } from "vitest";
import { adminOpenFor } from "../admin";

describe("plattformadmin uten token", () => {
  it("er bare åpent i ren demo uten database og uten token", () => {
    expect(adminOpenFor({ supabaseConfigured: false, demoAllowed: true, token: undefined })).toBe(true);
  });
  it("er stengt så snart Supabase er satt opp, også i utvikling", () => {
    expect(adminOpenFor({ supabaseConfigured: true, demoAllowed: true, token: undefined })).toBe(false);
  });
  it("krever tokenet når det er lagt inn", () => {
    expect(adminOpenFor({ supabaseConfigured: false, demoAllowed: true, token: "x".repeat(24) })).toBe(false);
  });
  it("er stengt når demo-innlogging ikke er lov", () => {
    expect(adminOpenFor({ supabaseConfigured: false, demoAllowed: false, token: undefined })).toBe(false);
  });
});
