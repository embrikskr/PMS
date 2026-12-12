import { addDays, differenceInCalendarDays, startOfMonth, subMonths } from "date-fns";
import type { Booking, ChannelId, Property } from "./types";

export interface MonthStat {
  month: Date;
  revenue: number;
  lastYear: number;
  occupancy: number;
  adr: number;
}

export interface StatsInput {
  properties: Property[];
  /** Bookinger som ikke er avbestilt (inkl. blokkeringer). */
  activeBookings: Booking[];
  today: Date;
  /** Overstyr månedstall (demo). Ellers beregnes de fra bookingene. */
  monthlyRevenue?: MonthStat[];
}

/** Nøkkeltall regnet ut fra bookingene. Lages i useData() og på serveren. */
export function createStats({ properties, activeBookings, today, monthlyRevenue }: StatsInput) {
  const stays = activeBookings.filter((b) => (b.kind ?? "reservation") !== "block");
  const staysOn = (d: Date) => activeBookings.filter((b) => b.checkIn <= d && b.checkOut > d);

  function occupancy(from: Date, days: number, propertyId?: string) {
    const props = propertyId ? properties.filter((p) => p.id === propertyId) : properties;
    if (!props.length || days <= 0) return 0;
    let booked = 0;
    for (let i = 0; i < days; i++) {
      const day = addDays(from, i);
      booked += stays.filter((b) => b.checkIn <= day && b.checkOut > day && props.some((p) => p.id === b.propertyId)).length;
    }
    return (booked / (days * props.length)) * 100;
  }

  function revenueBetween(from: Date, to: Date, propertyId?: string) {
    let sum = 0;
    for (const b of stays) {
      if (propertyId && b.propertyId !== propertyId) continue;
      if (b.checkOut <= from || b.checkIn >= to || !b.nights) continue;
      for (let i = 0; i < b.nights; i++) {
        const day = addDays(b.checkIn, i);
        if (day >= from && day < to) sum += b.accommodation / b.nights;
      }
    }
    return Math.round(sum);
  }

  function nightsBetween(from: Date, to: Date) {
    let n = 0;
    for (const b of stays) {
      if (b.checkOut <= from || b.checkIn >= to) continue;
      for (let i = 0; i < b.nights; i++) {
        const day = addDays(b.checkIn, i);
        if (day >= from && day < to) n++;
      }
    }
    return n;
  }

  const months: MonthStat[] =
    monthlyRevenue ??
    Array.from({ length: 12 }, (_, i) => {
      const month = startOfMonth(subMonths(today, 11 - i));
      const end = startOfMonth(subMonths(today, 10 - i));
      const revenue = revenueBetween(month, end);
      const nights = nightsBetween(month, end);
      const days = differenceInCalendarDays(end, month);
      return {
        month,
        revenue,
        lastYear: revenueBetween(subMonths(month, 12), subMonths(end, 12)),
        occupancy: properties.length ? Math.round((nights / (days * properties.length)) * 100) : 0,
        adr: nights ? Math.round(revenue / nights) : 0,
      };
    });

  function channelMix(from = addDays(today, -60), to = addDays(today, 60)) {
    const map = new Map<ChannelId, { count: number; revenue: number }>();
    for (const b of stays) {
      if (b.checkIn < from || b.checkIn > to) continue;
      const cur = map.get(b.channel) ?? { count: 0, revenue: 0 };
      cur.count++;
      cur.revenue += b.total;
      map.set(b.channel, cur);
    }
    return [...map.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.revenue - a.revenue);
  }

  /** Ledige netter («hull») på 1–3 netter mellom bookinger de neste N dagene. */
  function gaps(days = 30) {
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

  function kpis() {
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const revenue = revenueBetween(monthStart, monthEnd);
    const nights = nightsBetween(monthStart, monthEnd);
    const adr = nights ? revenue / nights : 0;
    const daysInMonth = differenceInCalendarDays(monthEnd, monthStart);
    const revpar = properties.length ? revenue / (daysInMonth * properties.length) : 0;
    const last = months[months.length - 1];
    return {
      revenue,
      /** Endring mot samme måned i fjor. null når vi mangler fjorårets tall. */
      revenueDelta: last && last.lastYear ? (last.revenue / last.lastYear - 1) * 100 : null,
      occ30: occupancy(today, 30),
      adr,
      revpar,
      upcoming: stays.filter((b) => b.checkIn > today && differenceInCalendarDays(b.checkIn, today) <= 30).length,
    };
  }

  return { occupancy, revenueBetween, channelMix, gaps, kpis, monthlyRevenue: months, staysOn };
}
