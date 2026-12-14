import { beforeEach, describe, expect, it } from "vitest";
import { clearDemoOutbox, demoOutbox } from "@/lib/email";
import { createTask, DEMO_ORG_ID, getTask, listTasks, updateTask } from "@/lib/ops/source";
import { cleaningProofForBooking, createFollowupTask, emailCleanerLink, listOpenIssues, newCleanerLink, revokeCleanerLink, saveCleaner, savePropertyCleaning, setIssueResolved, taskProof } from "./host";
import { ensureAssignments, notifyCleaners, sendDailyDigests } from "./notify";
import { resetRateLimit, tooMany } from "./ratelimit";
import { applyStaffAction, myTasks, staffSession, taskDetail, type StaffSession } from "./service";
import { getStaffStore, hashToken, resetStaffStore } from "./store";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ORG = DEMO_ORG_ID;
const tokenOf = (link: string) => link.split("/renhold/k/")[1];
let seq = 0;

/** Ny vasker med gyldig lenke og sesjon. */
async function cleaner(name = `Testvasker ${++seq}`, extra: { email?: string; language?: string } = {}) {
  const c = await saveCleaner(ORG, { name, email: extra.email ?? `vasker${seq}@example.com`, language: extra.language });
  const { link } = await newCleanerLink(ORG, c.id);
  const session = (await staffSession(tokenOf(link)))!;
  return { c, link, token: tokenOf(link), session };
}

async function task(assignee: string, due: Date, type: "Vask" | "Vedlikehold" = "Vask") {
  return createTask(ORG, { title: "Vask etter utsjekk", type, propertyId: "p1", assignee, due, priority: "normal", checklist: [{ label: "Vask bad og kjøkken", done: false }] });
}

beforeEach(() => {
  resetStaffStore();
  resetRateLimit();
  clearDemoOutbox();
});

describe("personlig lenke", () => {
  it("lagrer bare hash av tokenet, og lenken har ikke navn i seg", async () => {
    const { c, link, token, session } = await cleaner("Anna Kowalska");
    expect(link).not.toMatch(/Anna|Kowalska/i);
    expect(token.length).toBeGreaterThanOrEqual(40);
    const row = (await getStaffStore().getCleaner(ORG, c.id))!;
    expect(row.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(row)).not.toContain(token);
    expect(session).toMatchObject({ orgId: ORG, cleanerId: c.id, name: "Anna Kowalska" });
  });

  it("ukjent token, gammel navnebasert lenke og tomt token avvises", async () => {
    await cleaner();
    expect(await staffSession("x".repeat(43))).toBeNull();
    expect(await staffSession(null)).toBeNull();
    expect(await staffSession("")).toBeNull();
    // Gammelt format: signert «org:navn».
    expect(await staffSession(`${Buffer.from(JSON.stringify({ p: "staff", v: `${ORG}:Kari Nilsen`, e: 9999999999 })).toString("base64url")}.abc`)).toBeNull();
  });

  it("tilbaketrekking og ny lenke stenger den gamle med en gang", async () => {
    const { c, token } = await cleaner();
    const { link: link2 } = await newCleanerLink(ORG, c.id);
    expect(await staffSession(token)).toBeNull();
    expect(await staffSession(tokenOf(link2))).not.toBeNull();
    const after = await revokeCleanerLink(ORG, c.id);
    expect(after.hasLink).toBe(false);
    expect(await staffSession(tokenOf(link2))).toBeNull();
  });

  it("deaktivert vasker slipper ikke inn", async () => {
    const { c, token } = await cleaner();
    await saveCleaner(ORG, { id: c.id, name: c.name, email: c.email, active: false });
    expect(await staffSession(token)).toBeNull();
  });

  it("vaskeren ser og endrer bare egne oppgaver", async () => {
    const a = await cleaner();
    const b = await cleaner();
    const tomorrow = new Date(Date.now() + 86400000);
    const mine = await task(a.c.name, tomorrow);
    const theirs = await task(b.c.name, tomorrow);
    const list = await myTasks(a.session);
    expect(list.map((t) => t.id)).toContain(mine.id);
    expect(list.map((t) => t.id)).not.toContain(theirs.id);
    await expect(taskDetail(a.session, theirs.id)).rejects.toThrow(/Fant ikke/);
    await expect(applyStaffAction(a.session, theirs.id, { type: "start" })).rejects.toThrow(/Fant ikke/);
    await expect(applyStaffAction(a.session, theirs.id, { type: "photo", dataUrl: PNG })).rejects.toThrow(/Fant ikke/);
    // Riktig organisasjon, men et annet navn enn tokenet tilhører: ingen tilgang.
    const other: StaffSession = { ...a.session, name: "Noen andre" };
    await expect(taskDetail(other, mine.id)).rejects.toThrow(/Fant ikke/);
  });

  it("sender lenken på e-post på vaskerens språk", async () => {
    const { c } = await cleaner("Piotr", { language: "pl", email: "piotr@example.com" });
    const r = await emailCleanerLink(ORG, c.id);
    expect(r.demo).toBe(true);
    const mail = demoOutbox()[0];
    expect(mail.to).toEqual(["piotr@example.com"]);
    expect(mail.subject).toBe("Twój link do aplikacji sprzątania");
    const token = tokenOf(mail.text.split("\n").at(-1)!);
    expect((await staffSession(token))?.cleanerId).toBe(c.id);
  });
});

describe("vaskeappen: oppgave, bilder, avvik og tid", () => {
  it("viser bare det oppgaven trenger: aldri gjestens navn, kontaktinfo eller beløp", async () => {
    const { session, c } = await cleaner();
    const withBooking = (await listTasks(ORG)).find((t) => t.bookingId && t.type === "Vask")!;
    await updateTask(ORG, withBooking.id, { assignee: c.name });
    const d = await taskDetail(session, withBooking.id);
    const json = JSON.stringify(d);
    expect(json).not.toMatch(/firstName|guestName|email|phone|total|accommodation|paid/i);
    expect(d.doorCode).toBeNull();
    // Dørkode vises først når verten selv har lagt inn en.
    await savePropertyCleaning(ORG, withBooking.propertyId, { doorCode: "7391", cleanerNote: "Søppel hentes torsdag" });
    const d2 = await taskDetail(session, withBooking.id);
    expect(d2.doorCode).toBe("7391");
    expect(d2.hostNotes).toEqual(["Søppel hentes torsdag"]);
  });

  it("sjekkliste, bilde, avvik, ferdig og tidsbruk lagres og vises for verten", async () => {
    const { session, c } = await cleaner();
    const t = await task(c.name, new Date());
    await applyStaffAction(session, t.id, { type: "start" });
    await expect(applyStaffAction(session, t.id, { type: "done" })).rejects.toMatchObject({ key: "errChecklist" });
    await applyStaffAction(session, t.id, { type: "check", index: 0, done: true });
    await expect(applyStaffAction(session, t.id, { type: "done" })).rejects.toMatchObject({ key: "errPhoto" });
    await applyStaffAction(session, t.id, { type: "photo", dataUrl: PNG });
    await expect(applyStaffAction(session, t.id, { type: "photo", dataUrl: "javascript:alert(1)" })).rejects.toMatchObject({ key: "errInvalidPhoto" });
    await expect(applyStaffAction(session, t.id, { type: "photo", dataUrl: `data:image/jpeg;base64,${"A".repeat(1_200_000)}` })).rejects.toMatchObject({ key: "errPhotoTooBig" });
    const before = (await listTasks(ORG)).length;
    await applyStaffAction(session, t.id, { type: "issue", text: "Tett sluk på badet", severity: "høy", photos: [PNG] });
    // Avviket blir egen vedlikeholdsoppgave med en gang (som i Breezeway); verten setter ansvarlig og frist.
    expect((await listTasks(ORG)).length).toBe(before + 1);
    await applyStaffAction(session, t.id, { type: "done" });

    // Lagringen er uavhengig av sesjonen: les alt på nytt som vert.
    const proof = (await taskProof(ORG, t.id))!;
    expect(proof.status).toBe("done");
    expect(proof.cleanerName).toBe(c.name);
    expect(proof.startedAt).toBeTruthy();
    expect(proof.finishedAt).toBeTruthy();
    expect(proof.minutes).toBeGreaterThanOrEqual(0);
    expect(proof.checklist.every((x) => x.done)).toBe(true);
    expect(proof.photos).toHaveLength(2);
    expect(proof.photos.filter((p) => p.issueId)).toHaveLength(1);
    expect(proof.issues[0]).toMatchObject({ text: "Tett sluk på badet", severity: "høy", status: "open" });

    const open = await listOpenIssues(ORG);
    expect(open.map((i) => i.text)).toContain("Tett sluk på badet");
    const issue = open.find((i) => i.text === "Tett sluk på badet")!;
    // Oppgaven ble laget da avviket kom inn; en til kan ikke lages.
    expect(await getTask(ORG, issue.followupTaskId!)).toMatchObject({ type: "Vedlikehold", assignee: "Ikke tildelt", priority: "høy" });
    await expect(createFollowupTask(ORG, issue.id)).rejects.toThrow(/allerede/);
    await setIssueResolved(ORG, issue.id, true);
    expect((await listOpenIssues(ORG)).some((i) => i.id === issue.id)).toBe(false);

    // Vaskeren ser sitt eget avvik med status.
    const d = await taskDetail(session, t.id);
    expect(d.report.issues[0].status).toBe("resolved");
  });

  it("bevis på vask per opphold", async () => {
    const { session, c } = await cleaner();
    const t = (await listTasks(ORG)).find((x) => x.bookingId && x.type === "Vask" && x.status !== "done")!;
    await updateTask(ORG, t.id, { assignee: c.name });
    await applyStaffAction(session, t.id, { type: "photo", dataUrl: PNG });
    const proofs = await cleaningProofForBooking(ORG, t.bookingId!);
    expect(proofs.find((p) => p.taskId === t.id)!.photos).toHaveLength(1);
  });
});

describe("varsler til vaskere", () => {
  const now = new Date("2027-03-10T10:00:00Z");
  const day = (d: number) => new Date(2027, 2, d);
  const mails = () => demoOutbox().filter((m) => m.tag === "cleaner-notify").reverse();

  it("ny oppgave innen 48 timer varsles én gang, på vaskerens språk", async () => {
    const { c } = await cleaner("Olena", { language: "uk", email: "olena@example.com" });
    await task(c.name, day(11));
    const first = await notifyCleaners(ORG, now);
    expect(first.emails).toBe(1);
    expect(mails()).toHaveLength(1);
    expect(mails()[0].to).toEqual(["olena@example.com"]);
    expect(mails()[0].subject).toMatch(/^Нове завдання: /);
    // Samme oppgave og versjon sendes aldri igjen, uansett hvor ofte cron kjører.
    await notifyCleaners(ORG, now);
    await notifyCleaners(ORG, new Date(now.getTime() + 15 * 60000));
    expect(mails()).toHaveLength(1);
  });

  it("flere endringer samles i én e-post", async () => {
    const { c } = await cleaner();
    await task(c.name, day(10));
    await task(c.name, day(11));
    await task(c.name, day(12));
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(1);
    expect(mails()[0].subject).toBe("Endringer i oppdragene dine: 3");
  });

  it("oppgaver lenger fram varsles ikke straks, men flytting inn i vinduet og avlysning varsles", async () => {
    const { c } = await cleaner();
    const t = await task(c.name, day(20));
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(0);
    // Uendret oppgave som bare nærmer seg gir ikke «ny»-varsel (oppsummeringen dekker den).
    await notifyCleaners(ORG, new Date("2027-03-19T10:00:00Z"));
    expect(mails()).toHaveLength(0);

    await updateTask(ORG, t.id, { due: day(11) });
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(1);
    expect(mails()[0].subject).toMatch(/^Endret oppdrag: /);
    expect(mails()[0].text).toMatch(/før: /);

    await updateTask(ORG, t.id, { assignee: "Ikke tildelt" });
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(2);
    expect(mails()[1].subject).toMatch(/^Avlyst oppdrag: /);
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(2);
  });

  it("verten kan slå av varsling per vasker, og ferdige oppgaver gir ikke avlysning", async () => {
    const off = await cleaner();
    await saveCleaner(ORG, { id: off.c.id, name: off.c.name, email: off.c.email, notify: false });
    await task(off.c.name, day(11));
    const on = await cleaner();
    const t = await task(on.c.name, day(11));
    await notifyCleaners(ORG, now);
    expect(mails().map((m) => m.to[0])).toEqual([on.c.email]);
    await updateTask(ORG, t.id, { status: "done" });
    await notifyCleaners(ORG, now);
    expect(mails()).toHaveLength(1);
  });

  it("daglig oppsummering sendes kvelden før, én gang, bare til dem som har oppgaver i morgen", async () => {
    const a = await cleaner("Jonas", { language: "lt", email: "jonas@example.com" });
    const b = await cleaner();
    await task(a.c.name, day(11));
    await task(a.c.name, day(11), "Vedlikehold");
    await task(b.c.name, day(13));
    // Kl. 11 norsk tid: for tidlig.
    expect((await sendDailyDigests(ORG, now)).emails).toBe(0);
    const evening = new Date("2027-03-10T18:30:00Z"); // 19:30 norsk tid
    const r = await sendDailyDigests(ORG, evening);
    expect(r.emails).toBe(1);
    const mail = mails().at(-1)!;
    expect(mail.to).toEqual(["jonas@example.com"]);
    expect(mail.subject).toBe("Rytojaus užduotys: 2");
    expect((await sendDailyDigests(ORG, new Date("2027-03-10T20:45:00Z"))).emails).toBe(0);
    expect(mails()).toHaveLength(1);
  });

  it("fast vasker per eiendom: ventende vaskeoppgaver uten vasker blir tildelt", async () => {
    const { c } = await cleaner();
    const t = await task("Ikke tildelt", day(11));
    // Bare automatisk opprettede oppgaver tildeles; manuelle røres ikke.
    await savePropertyCleaning(ORG, "p1", { cleanerId: c.id });
    const auto = (await listTasks(ORG)).find((x) => x.autoCreated && x.type === "Vask" && x.status === "todo" && x.propertyId === "p1");
    if (auto) await updateTask(ORG, auto.id, { assignee: "Ikke tildelt" });
    expect(await ensureAssignments(ORG)).toBe(auto ? 1 : 0);
    if (auto) expect((await getTask(ORG, auto.id))!.assignee).toBe(c.name);
    expect((await getTask(ORG, t.id))!.assignee).toBe("Ikke tildelt");
  });

  it("bookinger gir vaskeoppgave som flyttes og avlyses med bookingen (datalaget)", async () => {
    const { getServiceRepo } = await import("@/lib/data");
    const repo = getServiceRepo(ORG);
    const start = new Date(Date.now() + 400 * 86400000);
    const d = (n: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + n);
    const b = await repo.createBooking({ propertyId: "p1", checkIn: d(0), checkOut: d(3), guest: { name: "Test Gjest" }, adults: 2, status: "bekreftet" });
    const find = async () => (await listTasks(ORG)).find((x) => x.bookingId === b.id && x.type === "Vask");
    const created = (await find())!;
    expect(created.autoCreated).toBe(true);
    expect(created.assignee).not.toBe("Ikke tildelt");
    expect(created.due.getTime()).toBe(d(3).getTime());
    await repo.updateBooking(b.id, { checkOut: d(4) });
    expect((await find())!.due.getTime()).toBe(d(4).getTime());
    await repo.updateBooking(b.id, { status: "avbestilt" });
    expect(await find()).toBeUndefined();
  });
});

describe("rate limit", () => {
  it("avviser over grensen og slipper til igjen etter vinduet", () => {
    for (let i = 0; i < 5; i++) expect(tooMany("k", 5, 1000, 1000 + i)).toBe(false);
    expect(tooMany("k", 5, 1000, 1010)).toBe(true);
    expect(tooMany("annen", 5, 1000, 1010)).toBe(false);
    expect(tooMany("k", 5, 1000, 5000)).toBe(false);
  });
});
