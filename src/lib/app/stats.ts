import { addDays, differenceInCalendarDays } from "date-fns";
import { activeBookings, properties, today, staysOn, monthlyRevenue } from "./data";
import type { ChannelId } from "./types";

export function occupancy(from: Date, days: number, propertyId?: string) {
  const props = propertyId ? properties.filter((p) => p.id === propertyId) : properties;
  let booked = 0;
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    booked += staysOn(day).filter((b) => props.some((p) => p.id === b.propertyId)).length;
  }
  return (booked / (days * props.length)) * 100;
}

export function revenueBetween(from: Date, to: Date, propertyId?: string) {
  let sum = 0;
  for (const b of activeBookings) {
    if (propertyId && b.propertyId !== propertyId) continue;
    for (let i = 0; i < b.nights; i++) {
      const day = addDays(b.checkIn, i);
      if (day >= from && day < to) sum += b.accommodation / b.nights;
    }
  }
  return Math.round(sum);
}

export function channelMix(from = addDays(today, -60), to = addDays(today, 60)) {
  const map = new Map<ChannelId, { count: number; revenue: number }>();
  for (const b of activeBookings) {
    if (b.checkIn < from || b.checkIn > to) continue;
    const cur = map.get(b.channel) ?? { count: 0, revenue: 0 };
    cur.count++;
    cur.revenue += b.total;
    map.set(b.channel, cur);
  }
  return [...map.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.revenue - a.revenue);
}

/** Ledige netter («hull») mellom bookinger de neste N dagene. */
export function gaps(days = 30) {
  const out: { propertyId: string; start: Date; nights: number }[] = [];
  for (const p of properties) {
    let run: Date | null = null;
    let len = 0;
    for (let i = 0; i <= days; i++) {
      const day = addDays(today, i);
      const busy = staysOn(day).some((b) => b.propertyId === p.id);
      if (!busy && i < days) {
        if (!run) run = day;
        len++;
      } else if (run) {
        if (len <= 3) out.push({ propertyId: p.id, start: run, nights: len });
        run = null;
        len = 0;
      }
    }
  }
  return out.sort((a, b) => +a.start - +b.start);
}

export function kpis() {
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const revenue = revenueBetween(monthStart, monthEnd);
  const occ30 = occupancy(today, 30);
  const nights = activeBookings.reduce((s, b) => {
    let n = 0;
    for (let i = 0; i < b.nights; i++) {
      const d = addDays(b.checkIn, i);
      if (d >= monthStart && d < monthEnd) n++;
    }
    return s + n;
  }, 0);
  const adr = nights ? revenue / nights : 0;
  const daysInMonth = differenceInCalendarDays(monthEnd, monthStart);
  const revpar = revenue / (daysInMonth * properties.length);
  const last = monthlyRevenue[monthlyRevenue.length - 1];
  return {
    revenue,
    revenueDelta: (last.revenue / last.lastYear - 1) * 100,
    occ30,
    adr,
    revpar,
    upcoming: activeBookings.filter((b) => b.checkIn > today && differenceInCalendarDays(b.checkIn, today) <= 30).length,
  };
}
