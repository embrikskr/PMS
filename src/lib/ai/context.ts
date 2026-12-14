/**
 * Kompakt, ekte sammendrag av vertens egne tall, som kontekst til «Spør Polaris AI».
 * Ren funksjon over et utdrag av datalaget, uten oppdiktede tall. Ingen
 * gjestenavn eller kontaktinfo sendes med.
 */
export type ContextBooking = {
  propertyId: string;
  channel: string;
  checkIn: Date;
  checkOut: Date;
  status: string;
  accommodation: number;
  total: number;
  kind?: string;
};

export type ContextInput = {
  currency: string;
  properties: { id: string; name: string; city?: string; baseRate?: number; minNights?: number; status?: string; channels?: string[] }[];
  bookings: ContextBooking[];
  unreadConversations: number;
  openTasks: number;
};

const DAY = 86_400_000;
const MAX_PROPERTIES = 40;

function utcDay(d: Date): number {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

function monthKey(y: number, m: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

type Cell = { netter: number; inntekt: number; bookinger: number };

export function buildHostContext(input: ContextInput, now: Date = new Date(), monthsBack = 6, monthsAhead = 6) {
  const months: { key: string; start: number; end: number; days: number }[] = [];
  for (let i = -monthsBack; i <= monthsAhead; i++) {
    const y = now.getFullYear();
    const m = now.getMonth() + i;
    const start = Date.UTC(y, m, 1);
    const end = Date.UTC(y, m + 1, 1);
    const d = new Date(start);
    months.push({ key: monthKey(d.getUTCFullYear(), d.getUTCMonth()), start, end, days: Math.round((end - start) / DAY) });
  }

  const active = input.bookings.filter((b) => b.status !== "avbestilt" && b.status !== "cancelled" && (!b.kind || b.kind === "reservation"));
  const blocked = input.bookings.filter((b) => b.status !== "avbestilt" && b.kind && b.kind !== "reservation");
  const props = input.properties.filter((p) => p.status !== "utkast");
  const cells = new Map<string, Cell>();
  const blockedNights = new Map<string, number>();
  const channelNights: Record<string, number> = {};
  const cell = (pid: string, key: string) => {
    const k = `${pid}|${key}`;
    let c = cells.get(k);
    if (!c) cells.set(k, (c = { netter: 0, inntekt: 0, bookinger: 0 }));
    return c;
  };

  for (const b of active) {
    const ci = utcDay(b.checkIn);
    const co = utcDay(b.checkOut);
    const nights = Math.max(1, Math.round((co - ci) / DAY));
    const perNight = (b.accommodation || b.total || 0) / nights;
    for (const m of months) {
      const overlap = Math.max(0, Math.min(co, m.end) - Math.max(ci, m.start)) / DAY;
      if (overlap <= 0) continue;
      const c = cell(b.propertyId, m.key);
      c.netter += overlap;
      c.inntekt += perNight * overlap;
      if (ci >= m.start && ci < m.end) c.bookinger += 1;
      channelNights[b.channel] = (channelNights[b.channel] ?? 0) + overlap;
    }
  }
  for (const b of blocked) {
    const ci = utcDay(b.checkIn);
    const co = utcDay(b.checkOut);
    for (const m of months) {
      const overlap = Math.max(0, Math.min(co, m.end) - Math.max(ci, m.start)) / DAY;
      if (overlap > 0) blockedNights.set(`${b.propertyId}|${m.key}`, (blockedNights.get(`${b.propertyId}|${m.key}`) ?? 0) + overlap);
    }
  }

  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);
  const listed = props.slice(0, MAX_PROPERTIES);

  const portefølje = months.map((m) => {
    let netter = 0;
    let inntekt = 0;
    let bookinger = 0;
    for (const p of props) {
      const c = cells.get(`${p.id}|${m.key}`);
      if (c) {
        netter += c.netter;
        inntekt += c.inntekt;
        bookinger += c.bookinger;
      }
    }
    return {
      måned: m.key,
      beleggProsent: pct(netter, m.days * props.length),
      bookedeNetter: Math.round(netter),
      inntektOvernatting: Math.round(inntekt),
      nyeOpphold: bookinger,
      snittprisPerNatt: netter > 0 ? Math.round(inntekt / netter) : null,
    };
  });

  const eiendommer = listed.map((p) => ({
    navn: p.name,
    sted: p.city ?? null,
    grunnpris: p.baseRate ?? null,
    minimumNetter: p.minNights ?? null,
    kanaler: p.channels ?? [],
    status: p.status ?? null,
    måneder: months.map((m) => {
      const c = cells.get(`${p.id}|${m.key}`) ?? { netter: 0, inntekt: 0, bookinger: 0 };
      const sperret = Math.round(blockedNights.get(`${p.id}|${m.key}`) ?? 0);
      return {
        måned: m.key,
        beleggProsent: pct(c.netter, m.days),
        bookedeNetter: Math.round(c.netter),
        inntekt: Math.round(c.inntekt),
        snittpris: c.netter > 0 ? Math.round(c.inntekt / c.netter) : null,
        ...(sperret ? { sperretAvVert: sperret } : {}),
      };
    }),
  }));

  const today = utcDay(now);
  const upcoming = active.filter((b) => utcDay(b.checkIn) >= today && utcDay(b.checkIn) < today + 30 * DAY).length;

  return {
    dato: new Date(today).toISOString().slice(0, 10),
    valuta: input.currency,
    forklaring: "Inntekt er overnatting fordelt på nettene i hver måned, uten renhold og gebyrer. Belegg er bookede netter delt på alle netter. Fremtidige måneder viser bare det som er booket til nå.",
    antallEiendommer: props.length,
    ...(props.length > listed.length ? { merknad: `Bare de ${listed.length} første eiendommene er listet enkeltvis. Porteføljetallene gjelder alle.` } : {}),
    portefølje,
    eiendommer,
    netterPerKanal: Object.fromEntries(Object.entries(channelNights).map(([k, v]) => [k, Math.round(v)])),
    ankomsterNeste30Dager: upcoming,
    ulesteSamtaler: input.unreadConversations,
    åpneOppgaver: input.openTasks,
  };
}
