import { describe, expect, it } from "vitest";
import { isOwnerEmail, ownerEmails } from "./owner";

describe("OWNER_EMAILS", () => {
  it("leser kommaseparert liste uten mellomrom og store bokstaver", () => {
    expect(ownerEmails(" A@b.no, c@d.no ,,")).toEqual(["a@b.no", "c@d.no"]);
  });
  it("kjenner igjen eieren uansett store og små bokstaver", () => {
    expect(isOwnerEmail("A@B.no", "a@b.no")).toBe(true);
  });
  it("slipper ingen inn når listen er tom eller e-posten mangler", () => {
    expect(isOwnerEmail("a@b.no", "")).toBe(false);
    expect(isOwnerEmail(null, "a@b.no")).toBe(false);
  });
});
