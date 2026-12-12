import { describe, expect, it } from "vitest";
import { PersistenceConfigError, storeModeFor } from "../persistence";

describe("lagring med service role-nøkkel", () => {
  it("demo (ingen Supabase) lagrer i minnet", () => {
    expect(storeModeFor(false, { NODE_ENV: "production" })).toBe("memory");
    expect(storeModeFor(false, { NODE_ENV: "production", SUPABASE_SERVICE_ROLE_KEY: "x" })).toBe("memory");
  });

  it("Supabase med nøkkel lagrer i databasen", () => {
    expect(storeModeFor(true, { NODE_ENV: "production", SUPABASE_SERVICE_ROLE_KEY: "x" })).toBe("live");
  });

  it("Supabase uten nøkkel er en feil i produksjon, ikke stille minnelagring", () => {
    expect(storeModeFor(true, { NODE_ENV: "production" })).toBe("misconfigured");
    expect(storeModeFor(true, { NODE_ENV: "development" })).toBe("memory");
    expect(new PersistenceConfigError("Betalinger").message).toMatch(/Betalinger kan ikke lagres: SUPABASE_SERVICE_ROLE_KEY mangler/);
  });
});
