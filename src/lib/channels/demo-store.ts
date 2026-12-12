import { addDays, staysOverlap, todayISO } from "./dates";
import { MemoryChannelStore } from "./memory-store";
import type { BookingUpsert } from "./store";
import type { ChannelConnection, ChannelId, StayRecord } from "./types";

/**
 * Kanallager for demomodus. Koblinger, synklogg, konflikter og eksportadresser
 * ligger i minnet (som MemoryChannelStore), men bookingene skrives rett inn i
 * demodataene dashbordet leser (globalThis.__fjordlyDemo, se src/lib/data/demo.ts).
 * Slik dukker importerte opphold opp i kalenderen også uten database.
 */

export const DEMO_ORG_ID = "demo";

/** Det vi trenger av demo-bookingen. Resten av feltene eies av datalaget. */
interface DemoBooking {
  id: string;
  code: string;
  propertyId: string;
  unitId?: string;
  guestId: string;
  channel: string;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  adults: number;
  children: number;
  status: string;
  accommodation: number;
  cleaningFee: number;
  channelFee: number;
  taxes: number;
  total: number;
  paid: number;
  createdAt: Date;
  notes?: string;
  kind?: StayRecord["kind"];
  source?: string;
  currency?: string;
  hold?: boolean;
  /** Bare på importerte: referansen hos kanalen og kanalen slik kanallaget kjenner den. */
  externalRef?: string;
  importChannel?: ChannelId;
}

interface DemoProperty {
  id: string;
  unitId?: string;
  name: string;
  nickname?: string;
}

interface DemoGuest {
  id: string;
  name: string;
}

export interface DemoDataState {
  properties: DemoProperty[];
  guests: DemoGuest[];
  bookings: DemoBooking[];
  seq: number;
  /** Demo-organisasjonen (bare språket brukes her, til varsler). */
  org?: { locale?: string | null };
  /** Kalenderoverstyringer per eiendom og dag (YYYY-MM-DD), satt av verten i kalenderen. */
  calendar?: Record<string, Record<string, { price?: number; minStay?: number; closed?: boolean } | undefined> | undefined>;
}

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Demodataene bruker lokal midnatt for dagsdatoer. */
const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const nightsBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

const CHANNEL_LABEL: Record<string, string> = {
  airbnb: "Airbnb",
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  google: "Google",
  other: "annen kalender",
};

export class DemoChannelStore extends MemoryChannelStore {
  /** Innholdet i eksempelkalenderne (kobling → .ics). */
  demoFeeds = new Map<string, string>();
  seeded = false;

  constructor(private readonly data: () => Promise<DemoDataState>) {
    super();
    this.ownerEmails.set(DEMO_ORG_ID, ["eier@demo.example"]);
  }

  private unitOf(b: DemoBooking): string {
    return b.unitId ?? b.propertyId;
  }

  private stayOf(b: DemoBooking, guests: DemoGuest[]): StayRecord {
    return {
      id: b.id,
      unitId: this.unitOf(b),
      checkIn: toISO(b.checkIn),
      checkOut: toISO(b.checkOut),
      status: b.status === "avbestilt" ? "cancelled" : "confirmed",
      kind: b.kind ?? "reservation",
      channel: b.importChannel ?? (b.channel as ChannelId),
      externalRef: b.externalRef ?? null,
      guestName: guests.find((g) => g.id === b.guestId)?.name ?? null,
      source: b.source ?? null,
      code: b.code,
    };
  }

  /** Sperrede dager og overstyringer fra demokalenderen (samme data som /app/kalender viser). */
  override async listCalendar(unitId: string, from: string, to: string) {
    const s = await this.data();
    const property = s.properties.find((p) => (p.unitId ?? p.id) === unitId);
    const days = (property && s.calendar?.[property.id]) || {};
    return Object.entries(days)
      .filter(([date, d]) => d && date >= from && date < to)
      .map(([date, d]) => ({ unitId, date, price: d!.price == null ? null : Number(d!.price).toFixed(2), minStay: d!.minStay ?? null, closed: !!d!.closed }));
  }

  override async upsertBooking(input: BookingUpsert): Promise<string> {
    const s = await this.data();
    const property = s.properties.find((p) => (p.unitId ?? p.id) === input.unitId);
    if (!property) throw new Error("Fant ikke eiendommen");
    const checkIn = toDate(input.checkIn);
    const checkOut = toDate(input.checkOut);
    const nights = nightsBetween(input.checkIn, input.checkOut);
    const notes = input.internalNote
      ? `Importert fra ${CHANNEL_LABEL[input.channel] ?? "kanal"} (${input.internalNote})`
      : `Importert fra ${CHANNEL_LABEL[input.channel] ?? "kanal"}`;
    const existing = s.bookings.find((b) => b.externalRef === input.externalRef);
    if (existing) {
      Object.assign(existing, { checkIn, checkOut, nights, kind: input.kind, notes });
      if (existing.status === "avbestilt") existing.status = "bekreftet";
      s.bookings.sort((a, b) => +a.checkIn - +b.checkIn);
      return existing.id;
    }
    const id = `b${++s.seq}`;
    s.bookings.push({
      id,
      code: `IMP-${id.slice(1)}`,
      propertyId: property.id,
      unitId: input.unitId,
      guestId: "",
      // Dashbordet kjenner ikke kanalen «annet»; datalaget viser den som direkte (som i databasen).
      channel: input.channel === "other" ? "direct" : input.channel,
      importChannel: input.channel,
      externalRef: input.externalRef,
      checkIn,
      checkOut,
      nights,
      adults: input.adults ?? 0,
      children: input.children ?? 0,
      status: "bekreftet",
      accommodation: 0,
      cleaningFee: 0,
      channelFee: 0,
      taxes: 0,
      total: 0,
      paid: 0,
      createdAt: new Date(),
      notes,
      kind: input.kind,
      source: input.source,
      currency: "NOK",
    });
    s.bookings.sort((a, b) => +a.checkIn - +b.checkIn);
    return id;
  }

  override async cancelBooking(id: string) {
    const s = await this.data();
    const b = s.bookings.find((x) => x.id === id);
    // Bare importerte opphold kan avlyses herfra. Egne bookinger røres aldri.
    if (b?.externalRef) b.status = "avbestilt";
  }

  override async findBookingByExternalRef(_orgId: string, _channel: ChannelId, ref: string) {
    const s = await this.data();
    return s.bookings.find((b) => b.externalRef === ref)?.id ?? null;
  }

  override async listActiveStays(unitId: string, from: string, to: string): Promise<StayRecord[]> {
    const s = await this.data();
    return s.bookings
      .filter((b) => this.unitOf(b) === unitId && b.status !== "avbestilt" && (b.status !== "forespørsel" || b.hold))
      .map((b) => this.stayOf(b, s.guests))
      .filter((st) => staysOverlap(st.checkIn, st.checkOut, from, to));
  }

  override async getStays(ids: string[]): Promise<StayRecord[]> {
    const s = await this.data();
    return s.bookings.filter((b) => ids.includes(b.id)).map((b) => this.stayOf(b, s.guests));
  }

  override async getOrgLocale() {
    return (await this.data()).org?.locale ?? null;
  }

  override async getUnitName(unitId: string) {
    const s = await this.data();
    return s.properties.find((p) => (p.unitId ?? p.id) === unitId)?.name ?? "Enhet";
  }

  /**
   * Legger inn to eksempelkalendere første gang. De går gjennom den vanlige
   * synken, men innholdet kommer fra minnet, ikke fra Airbnb/Booking.com.
   */
  async seedExamples(now: Date = new Date()): Promise<ChannelConnection[]> {
    if (this.seeded) return [];
    this.seeded = true;
    const s = await this.data();
    const today = todayISO(now);
    const made: ChannelConnection[] = [];
    const [first, second] = s.properties;

    if (first) {
      const c = this.addDemo("demo-airbnb", first, "airbnb", "https://www.airbnb.com/calendar/ical/eksempel.ics");
      this.demoFeeds.set(
        c.id,
        ics([
          { uid: "demo-res-1@airbnb.com", from: addDays(today, 200), to: addDays(today, 204), summary: "Reserved" },
          { uid: "demo-blk-1@airbnb.com", from: addDays(today, 210), to: addDays(today, 213), summary: "Airbnb (Not available)" },
        ]),
      );
      made.push(c);
    }
    if (second) {
      const c = this.addDemo("demo-booking", second, "booking", "https://ical.booking.com/v1/export?t=eksempel");
      const unitId = second.unitId ?? second.id;
      // Ett opphold som overlapper en eksisterende demobooking, så varselet om dobbeltbooking kan vises.
      const clash = s.bookings
        .filter((b) => this.unitOf(b) === unitId && b.status !== "avbestilt" && !b.externalRef && toISO(b.checkIn) > today)
        .sort((a, b) => +a.checkIn - +b.checkIn)[0];
      const events = [{ uid: "demo-res-2@booking.com", from: addDays(today, 220), to: addDays(today, 223), summary: "CLOSED - Not available" }];
      if (clash) {
        events.push({
          uid: "demo-clash@booking.com",
          from: addDays(toISO(clash.checkIn), 1),
          to: addDays(toISO(clash.checkOut), 1),
          summary: "CLOSED - Not available",
        });
      }
      this.demoFeeds.set(c.id, ics(events));
      made.push(c);
    }
    return made;
  }

  private addDemo(id: string, p: DemoProperty, channel: ChannelId, url: string): ChannelConnection {
    const c: ChannelConnection = {
      id,
      organizationId: DEMO_ORG_ID,
      propertyId: p.id,
      unitId: p.unitId ?? p.id,
      provider: "ical",
      channel,
      enabled: true,
      icalImportUrl: url,
      consecutiveFailures: 0,
      demo: true,
    };
    this.addConnection(c);
    return c;
  }
}

function ics(events: { uid: string; from: string; to: string; summary: string }[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Demo//Eksempelkalender//NO"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTART;VALUE=DATE:${e.from.replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${e.to.replaceAll("-", "")}`,
      `SUMMARY:${e.summary}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
