import { describe, expect, it } from "vitest";
import { calendarNote } from "./engine";

describe("calendarNote", () => {
  it("tar med bookinglenken og de fire siste sifrene fra Airbnb", () => {
    const d = "Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMABC123\nPhone Number (Last 4 Digits): 1234";
    expect(calendarNote(d)).toBe("https://www.airbnb.com/hosting/reservations/details/HMABC123\nTelefon slutter på 1234");
  });
  it("gir null når beskrivelsen ikke sier noe nyttig", () => {
    expect(calendarNote(null)).toBeNull();
    expect(calendarNote("CLOSED - Not available")).toBeNull();
  });
});
