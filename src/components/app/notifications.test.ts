import { addDays, addHours, startOfDay } from "date-fns";
import { describe, expect, it } from "vitest";
import type { Booking, Conversation, Task } from "@/lib/app/types";
import { buildNotifications, dueTaskCount, navBadges, requestCount, unreadCount } from "./notifications";

const now = new Date(2026, 11, 12, 14, 0);
const today = startOfDay(now);

const booking = (over: Partial<Booking>) => ({ id: "b1", propertyId: "p1", guestId: "g1", status: "bekreftet", nights: 3, createdAt: addHours(now, -2), ...over }) as Booking;
const conv = (over: Partial<Conversation>) => ({ id: "c1", guestId: "g1", unread: true, topic: "Parkering", messages: [{ id: "m1", from: "guest", text: "Hei", at: addHours(now, -1) }], ...over }) as Conversation;
const task = (over: Partial<Task>) => ({ id: "t1", title: "Vask", propertyId: "p1", status: "todo", due: addDays(today, -1), ...over }) as Task;

const names = { guestName: () => "Kari", guestNameById: () => "Kari", propertyName: () => "Hytta" };

describe("varseltelling", () => {
  it("teller uleste samtaler, oppgaver som må gjøres og forespørsler", () => {
    const conversations = [conv({}), conv({ id: "c2", unread: false }), conv({ id: "c3" })];
    const tasks = [task({}), task({ id: "t2", due: today }), task({ id: "t3", due: addDays(today, 2) }), task({ id: "t4", status: "done" })];
    const bookings = [booking({}), booking({ id: "b2", status: "forespørsel" }), booking({ id: "b3", status: "forespørsel", kind: "block" }), booking({ id: "b4", status: "avbestilt" })];
    expect(unreadCount(conversations)).toBe(2);
    expect(dueTaskCount(tasks, today)).toBe(2);
    expect(requestCount(bookings)).toBe(1);
    expect(navBadges({ conversations, tasks, bookings, today })).toEqual({ "/app/innboks": 2, "/app/oppgaver": 2, "/app/bookinger": 1 });
  });

  it("tom organisasjon gir ingen varsler og ingen merker", () => {
    const empty = { bookings: [], conversations: [], tasks: [], today };
    expect(buildNotifications({ ...empty, now, ...names })).toEqual([]);
    expect(Object.values(navBadges(empty)).every((n) => n === 0)).toBe(true);
  });

  it("lager varsler fra ekte hendelser, nyeste først", () => {
    const list = buildNotifications({
      now,
      today,
      ...names,
      bookings: [
        booking({}),
        booking({ id: "old", createdAt: addDays(now, -5) }),
        booking({ id: "req", status: "forespørsel", createdAt: addDays(now, -4) }),
        booking({ id: "blk", kind: "block" }),
        booking({ id: "gone", status: "avbestilt" }),
      ],
      conversations: [conv({}), conv({ id: "read", unread: false })],
      tasks: [task({}), task({ id: "future", due: addDays(today, 1) }), task({ id: "done", status: "done" })],
    });
    expect(list.map((n) => n.id)).toEqual(["message:c1:m1", "booking:b1", "task:t1", "request:req"]);
    expect(list[0]).toMatchObject({ kind: "message", text: "Ulest melding fra Kari: Parkering", href: "/app/innboks?c=c1" });
    expect(list[1].text).toBe("Ny booking: Kari, Hytta, 3 netter");
    expect(list[2].text).toBe("Forfalt oppgave: Vask (Hytta)");
  });

  it("ekstra varsler (f.eks. mislykket synk) legges øverst", () => {
    const extra = [{ id: "sync:1", kind: "sync" as const, text: "Kalendersynk feilet", at: addDays(now, -3), href: "/app/kanaler" }];
    const list = buildNotifications({ now, today, ...names, bookings: [booking({})], conversations: [], tasks: [], extra });
    expect(list.map((n) => n.id)).toEqual(["sync:1", "booking:b1"]);
  });
});
