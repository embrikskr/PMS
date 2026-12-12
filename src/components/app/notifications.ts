/**
 * Varsler og tall-merker i topplinje og sidemeny. Bygges bare fra ekte data i
 * snapshotet (bookinger, samtaler, oppgaver): ingen faste eksempelvarsler.
 */
import { differenceInCalendarDays } from "date-fns";
import type { Booking, Conversation, Task } from "@/lib/app/types";

export type NotificationKind = "booking" | "request" | "message" | "task" | "sync";

export interface NotificationItem {
  id: string;
  kind: NotificationKind;
  text: string;
  /** Når hendelsen skjedde. */
  at: Date;
  href: string;
}

export interface NotificationInput {
  bookings: Booking[];
  conversations: Conversation[];
  tasks: Task[];
  today: Date;
  /** Nåtidspunkt (for «nye bookinger siste to døgn»). */
  now?: Date;
  guestName: (b: Booking) => string;
  guestNameById: (guestId: string) => string;
  propertyName: (propertyId: string) => string;
  /**
   * KOBLING: ekstra varsler fra andre deler, f.eks. mislykket kanalsynk eller
   * dobbeltbooking fra kanallaget. Legges øverst.
   */
  extra?: NotificationItem[];
}

const NEW_BOOKING_HOURS = 48;
export const MAX_NOTIFICATIONS = 12;

const isStay = (b: Booking) => (b.kind ?? "reservation") === "reservation" && b.status !== "avbestilt";
const nights = (n: number) => `${n} ${n === 1 ? "natt" : "netter"}`;

/** Uleste samtaler: tallet på innboksen. */
export function unreadCount(conversations: Conversation[]): number {
  return conversations.filter((c) => c.unread).length;
}

/** Åpne oppgaver som forfaller i dag eller er forfalt. */
export function dueTaskCount(tasks: Task[], today: Date): number {
  return tasks.filter((t) => t.status !== "done" && differenceInCalendarDays(t.due, today) <= 0).length;
}

/** Bookingforespørsler som venter på svar. */
export function requestCount(bookings: Booking[]): number {
  return bookings.filter((b) => isStay(b) && b.status === "forespørsel").length;
}

/** Tall-merker i menyen, per lenke. 0 betyr at merket skjules. */
export function navBadges(input: Pick<NotificationInput, "bookings" | "conversations" | "tasks" | "today">): Record<string, number> {
  return {
    "/app/innboks": unreadCount(input.conversations),
    "/app/oppgaver": dueTaskCount(input.tasks, input.today),
    "/app/bookinger": requestCount(input.bookings),
  };
}

export function buildNotifications(input: NotificationInput): NotificationItem[] {
  const now = input.now ?? new Date();
  const out: NotificationItem[] = [];

  for (const b of input.bookings) {
    if (!isStay(b)) continue;
    if (b.status === "forespørsel") {
      out.push({ id: `request:${b.id}`, kind: "request", text: `Forespørsel fra ${input.guestName(b)}: ${input.propertyName(b.propertyId)}, ${nights(b.nights)}`, at: b.createdAt, href: `/app/bookinger/${b.id}` });
      continue;
    }
    const ageHours = (now.getTime() - b.createdAt.getTime()) / 3_600_000;
    if (ageHours >= 0 && ageHours <= NEW_BOOKING_HOURS) {
      out.push({ id: `booking:${b.id}`, kind: "booking", text: `Ny booking: ${input.guestName(b)}, ${input.propertyName(b.propertyId)}, ${nights(b.nights)}`, at: b.createdAt, href: `/app/bookinger/${b.id}` });
    }
  }

  for (const c of input.conversations) {
    if (!c.unread) continue;
    const last = c.messages[c.messages.length - 1];
    out.push({
      // Ny melding i samme samtale gir nytt varsel.
      id: `message:${c.id}:${last?.id ?? ""}`,
      kind: "message",
      text: `Ulest melding fra ${input.guestNameById(c.guestId)}${c.topic ? `: ${c.topic}` : ""}`,
      at: last?.at ?? now,
      href: `/app/innboks?c=${c.id}`,
    });
  }

  for (const t of input.tasks) {
    if (t.status === "done" || differenceInCalendarDays(t.due, input.today) >= 0) continue;
    out.push({ id: `task:${t.id}`, kind: "task", text: `Forfalt oppgave: ${t.title} (${input.propertyName(t.propertyId)})`, at: t.due, href: "/app/oppgaver" });
  }

  out.sort((a, b) => b.at.getTime() - a.at.getTime());
  return [...(input.extra ?? []), ...out].slice(0, MAX_NOTIFICATIONS);
}
