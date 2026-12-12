import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { QUICK_REPLY_VARIABLES } from "@/lib/inbox/quick-replies";
import { describeSend } from "@/lib/inbox/send-mode";
import { inboxApiError, inboxText } from "./inbox";
import { textProblems } from "./t3-check";

describe("innboks-tekster", () => {
  it("alle språk har samme nøkler som norsk, ingen tomme verdier og ingen forbudte ord", () => {
    expect(textProblems(inboxText)).toEqual([]);
  });

  it("alle hurtigsvar-felt har navn på alle språk", () => {
    for (const locale of locales) {
      for (const v of QUICK_REPLY_VARIABLES) expect(Object.keys(inboxText[locale].quick.vars)).toContain(v.key);
    }
    // Norsk skal være lik etikettene i lib-koden (de brukes i «FYLL INN»-markøren).
    for (const v of QUICK_REPLY_VARIABLES) expect((inboxText.nb.quick.vars as Record<string, string>)[v.key]).toBe(v.label);
  });

  it("norsk tekst for sendemåte er den samme som lib-koden gir", () => {
    const ical = describeSend({ channel: "airbnb", hasChannelThread: false, channelSendingAvailable: false });
    expect(ical).toMatchObject({ mode: "none", code: "ical", label: "Airbnb" });
    if (ical.mode === "none") {
      expect(inboxText.nb.sendNoneIcal("Airbnb")).toBe(ical.reason);
      expect(inboxText.nb.replyIn("Airbnb")).toBe(ical.externalLabel);
    }
    const noEmail = describeSend({ channel: "direct", hasChannelThread: false, channelSendingAvailable: false, guestEmail: null });
    expect(noEmail).toMatchObject({ mode: "none", code: "no_email" });
    if (noEmail.mode === "none") expect(inboxText.nb.sendNoneNoEmail).toBe(noEmail.reason);
    const email = describeSend({ channel: "direct", hasChannelThread: false, channelSendingAvailable: false, guestEmail: "g@example.com", hostEmail: "v@example.com" });
    if (email.mode === "email") expect(inboxText.nb.sendEmail(email.replyTo)).toBe(email.note);
  });

  it("feil fra API: norsk viser serverens tekst, andre språk oversetter koden", () => {
    const body = { error: "For mange AI-forespørsler. Prøv igjen om litt.", code: "rate_limited" };
    expect(inboxApiError("nb", body, "x")).toBe(body.error);
    expect(inboxApiError("sv", body, "x")).toBe(inboxText.sv.errors.rate_limited);
    expect(inboxApiError("fi", { error: "Ukjent norsk tekst", code: "noe_nytt" }, "reserve")).toBe("reserve");
    expect(inboxApiError("en", null, "fallback")).toBe("fallback");
    expect(inboxApiError("en", { code: "constructor" }, "fallback")).toBe("fallback");
  });
});
