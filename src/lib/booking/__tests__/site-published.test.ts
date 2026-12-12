import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/lib/site");
  vi.doUnmock("@/lib/supabase/env");
});

async function load(supabaseConfigured: boolean) {
  vi.resetModules();
  vi.doMock("@/lib/site", () => ({
    isSitePublished: async () => {
      throw new Error("databasen svarte ikke");
    },
  }));
  vi.doMock("@/lib/supabase/env", () => ({ isSupabaseConfigured: supabaseConfigured, supabaseUrl: "", supabaseAnonKey: "", siteUrl: () => "http://localhost:3000" }));
  return (await import("../service")).sitePublished;
}

describe("publisert-sjekken når oppslaget feiler", () => {
  it("lukket ved feil når databasen er satt opp", async () => {
    const sitePublished = await load(true);
    expect(await sitePublished("nordichosts")).toBe(false);
  });

  it("åpen bare i demo", async () => {
    const sitePublished = await load(false);
    expect(await sitePublished("nordichosts")).toBe(true);
  });
});
