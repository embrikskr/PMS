/**
 * Demo-data for dashboardet. Alt genereres deterministisk relativt til dagens dato,
 * slik at kalenderen alltid ser levende ut. Byttes ut med Supabase-spørringer senere.
 */
import { addDays, differenceInCalendarDays, startOfDay, subMonths, startOfMonth } from "date-fns";
import type {
  Booking,
  ChannelId,
  Conversation,
  Expense,
  Guest,
  Property,
  Review,
  Task,
  TeamMember,
} from "./types";

/** Gratis bilder fra Unsplash (Unsplash-lisens). */
export const img = (id: string | null | undefined, w = 1200) =>
  !id ? "" : /^(https?:)?\/\//.test(id) || id.startsWith("/") || id.startsWith("data:") ? id : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const today = startOfDay(new Date());

export const team: TeamMember[] = [
  { id: "t1", name: "Embrik", role: "Eier / admin", avatar: "#22426d", phone: "+47 900 00 001" },
  { id: "t2", name: "Maria Costa", role: "Renhold", avatar: "#b2701f", phone: "+47 900 00 002" },
  { id: "t3", name: "Ahmed Saleh", role: "Vaktmester", avatar: "#386db2", phone: "+47 900 00 003" },
  { id: "t4", name: "Sophie Klein", role: "Gjesteservice", avatar: "#7c5cff", phone: "+47 900 00 004" },
  { id: "t5", name: "Sparkle Cleaning", role: "Vaskebyrå", avatar: "#d4912a", phone: "+47 900 00 005" },
];

export const properties: Property[] = [
  {
    id: "p1",
    name: "Fjord View Cabin",
    nickname: "Fjord Cabin",
    type: "Hytte",
    city: "Balestrand",
    region: "Vestland",
    country: "Norge",
    bedrooms: 4,
    beds: 7,
    bathrooms: 2,
    maxGuests: 8,
    baseRate: 3200,
    minRate: 2200,
    cleaningFee: 1200,
    images: ["1449158743715-0a90ebb6d2d8", "1513694203232-719a280e022f", "1505691938895-1758d7feb511"],
    channels: ["airbnb", "booking", "vrbo", "direct"],
    rating: 4.94,
    reviewCount: 128,
    status: "aktiv",
    owner: "Sarah Mitchell",
    cleaner: "Maria Costa",
    amenities: ["Badstue", "Peis", "Robåt", "Fjordutsikt", "Elbillader", "Wi-Fi"],
    checkInTime: "16:00",
    checkOutTime: "11:00",
    lockType: "Nuki smartlås",
    description: "Tømmerhytte i vannkanten med panoramautsikt over Sognefjorden, badstue og egen brygge.",
  },
  {
    id: "p2",
    name: "Harbour Flat",
    nickname: "Harbour Flat",
    type: "Leilighet",
    city: "København",
    region: "Hovedstaden",
    country: "Danmark",
    bedrooms: 2,
    beds: 3,
    bathrooms: 1,
    maxGuests: 4,
    baseRate: 1850,
    minRate: 1250,
    cleaningFee: 650,
    images: ["1522708323590-d24dbb6b0267", "1502672260266-1c1ef2d93688", "1560448204-e02f11c3d0e2"],
    channels: ["airbnb", "booking", "expedia", "direct"],
    rating: 4.88,
    reviewCount: 342,
    status: "aktiv",
    owner: "Egen",
    cleaner: "Sparkle Cleaning",
    amenities: ["Sentralt", "Vaskemaskin", "Kaffemaskin", "Wi-Fi", "Arbeidsplass"],
    checkInTime: "15:00",
    checkOutTime: "11:00",
    lockType: "Igloohome kodelås",
    description: "Lyst loft med skråtak, to minutter fra Nyhavn og havnebussen.",
  },
  {
    id: "p3",
    name: "City Studio 7",
    nickname: "City Studio",
    type: "Leilighet",
    city: "Oslo",
    region: "Oslo",
    country: "Norge",
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    maxGuests: 2,
    baseRate: 1290,
    minRate: 890,
    cleaningFee: 450,
    images: ["1493809842364-78817add7ffb", "1586023492125-27b2c045efd7", "1484154218962-a197022b5858"],
    channels: ["airbnb", "booking", "direct"],
    rating: 4.81,
    reviewCount: 211,
    status: "aktiv",
    owner: "Daniel Weber",
    cleaner: "Sparkle Cleaning",
    amenities: ["Balkong", "Wi-Fi", "Smart-TV", "Sykkel"],
    checkInTime: "15:00",
    checkOutTime: "11:00",
    lockType: "Nøkkelboks",
    description: "Lyst studio midt i byen, med kafeer og mathall rett rundt hjørnet.",
  },
  {
    id: "p4",
    name: "Alpine Chalet",
    nickname: "Chalet",
    type: "Hytte",
    city: "Trysil",
    region: "Innlandet",
    country: "Norge",
    bedrooms: 5,
    beds: 10,
    bathrooms: 3,
    maxGuests: 12,
    baseRate: 4900,
    minRate: 2900,
    cleaningFee: 1800,
    images: ["1510798831971-661eb04b3739", "1542718610-a1d656d1884c", "1464146072230-91cabc968266"],
    channels: ["airbnb", "booking", "vrbo", "direct"],
    rating: 4.97,
    reviewCount: 76,
    status: "aktiv",
    owner: "Alpine Homes",
    cleaner: "Maria Costa",
    amenities: ["Ski-in/ski-out", "Badstue", "Boblebad", "Skirom", "Peis", "Elbillader"],
    checkInTime: "16:00",
    checkOutTime: "11:00",
    lockType: "Nuki smartlås",
    description: "Stor familiehytte rett i bakken med boblebad, badstue og plass til tolv.",
  },
  {
    id: "p5",
    name: "Lofoten Sea Cabin",
    nickname: "Sea Cabin",
    type: "Rorbu",
    city: "Reine",
    region: "Lofoten",
    country: "Norge",
    bedrooms: 2,
    beds: 4,
    bathrooms: 1,
    maxGuests: 5,
    baseRate: 2600,
    minRate: 1700,
    cleaningFee: 900,
    images: ["1531366936337-7c912a4589a7", "1506974210756-8e1b8985d348", "1499793983690-e29da59ef1c2"],
    channels: ["airbnb", "booking", "expedia", "google"],
    rating: 4.92,
    reviewCount: 164,
    status: "aktiv",
    owner: "Egen",
    cleaner: "Ahmed Saleh",
    amenities: ["Sjøutsikt", "Nordlys-varsel", "Kajakk", "Wi-Fi"],
    checkInTime: "15:00",
    checkOutTime: "10:00",
    lockType: "Nøkkelboks",
    description: "Rød sjøhytte på påler i Lofoten, med fjell og hav rett utenfor vinduet.",
  },
  {
    id: "p6",
    name: "Northern Lights Lodge",
    nickname: "Aurora Lodge",
    type: "Lodge",
    city: "Tromsø",
    region: "Troms",
    country: "Norge",
    bedrooms: 3,
    beds: 5,
    bathrooms: 2,
    maxGuests: 6,
    baseRate: 3600,
    minRate: 2400,
    cleaningFee: 1100,
    images: ["1520250497591-112f2f40a3f4", "1600585154340-be6161a56a0c", "1566073771259-6a8506099945"],
    channels: ["airbnb", "booking", "vrbo", "expedia", "direct"],
    rating: 4.9,
    reviewCount: 98,
    status: "aktiv",
    owner: "Arctic Stays AS",
    cleaner: "Ahmed Saleh",
    amenities: ["Glasstak", "Boblebad", "Nordlys-varsel", "Peis", "Wi-Fi"],
    checkInTime: "16:00",
    checkOutTime: "11:00",
    lockType: "Nuki smartlås",
    description: "Moderne lodge med glasstak i soverommet, laget for nordlysjakt.",
  },
  {
    id: "p7",
    name: "Mountain Panorama",
    nickname: "Panorama",
    type: "Hytte",
    city: "Øyer",
    region: "Innlandet",
    country: "Norge",
    bedrooms: 3,
    beds: 6,
    bathrooms: 2,
    maxGuests: 7,
    baseRate: 2800,
    minRate: 1800,
    cleaningFee: 1200,
    images: ["1518780664697-55e3ad937233", "1494526585095-c41746248156", "1571896349842-33c89424de2d"],
    channels: ["airbnb", "booking", "direct"],
    rating: 4.86,
    reviewCount: 57,
    status: "aktiv",
    owner: "Laura Bennett",
    cleaner: "Maria Costa",
    amenities: ["Panoramautsikt", "Badstue", "Peis", "Skiløyper", "Elbillader"],
    checkInTime: "16:00",
    checkOutTime: "11:00",
    lockType: "Nøkkelboks",
    description: "Fjellhytte med panoramautsikt over dalen og skiløyper fra døra.",
  },
  {
    id: "p8",
    name: "Old Town 12",
    nickname: "Old Town",
    type: "Leilighet",
    city: "Stockholm",
    region: "Stockholm",
    country: "Sverige",
    bedrooms: 2,
    beds: 2,
    bathrooms: 1,
    maxGuests: 4,
    baseRate: 1650,
    minRate: 1100,
    cleaningFee: 600,
    images: ["1560185007-cde436f6a4d0", "1554995207-c18c203602cb", "1556909114-f6e7ad7d3136"],
    channels: ["airbnb", "booking"],
    rating: 4.79,
    reviewCount: 143,
    status: "aktiv",
    owner: "Egen",
    cleaner: "CleanTeam AB",
    amenities: ["Sentralt", "Wi-Fi", "Balkong", "Oppvaskmaskin"],
    checkInTime: "15:00",
    checkOutTime: "11:00",
    lockType: "Kodelås",
    description: "Lys hjørneleilighet i Gamla stan med utsikt mot vannet.",
  },
];

const guestSeeds: [string, string, string, Guest["language"]][] = [
  ["Ingrid Solberg", "Norge", "🇳🇴", "nb"],
  ["Lukas Müller", "Tyskland", "🇩🇪", "de"],
  ["Emma Johansson", "Sverige", "🇸🇪", "sv"],
  ["James Carter", "USA", "🇺🇸", "en"],
  ["Sophie Laurent", "Frankrike", "🇫🇷", "fr"],
  ["Marco Rossi", "Italia", "🇮🇹", "en"],
  ["Freja Nielsen", "Danmark", "🇩🇰", "da"],
  ["Olivia Smith", "Storbritannia", "🇬🇧", "en"],
  ["Daan de Vries", "Nederland", "🇳🇱", "nl"],
  ["Elena Garcia", "Spania", "🇪🇸", "en"],
  ["Hiroshi Tanaka", "Japan", "🇯🇵", "en"],
  ["Anna Kowalska", "Polen", "🇵🇱", "en"],
  ["Erik Andersson", "Sverige", "🇸🇪", "sv"],
  ["Marie Dubois", "Frankrike", "🇫🇷", "fr"],
  ["Pieter Jansen", "Nederland", "🇳🇱", "nl"],
  ["Chloe Martin", "Canada", "🇨🇦", "en"],
  ["Jonas Weber", "Tyskland", "🇩🇪", "de"],
  ["Nora Eriksen", "Norge", "🇳🇴", "nb"],
  ["Liam O'Brien", "Irland", "🇮🇪", "en"],
  ["Mia Hansen", "Danmark", "🇩🇰", "da"],
  ["Aino Virtanen", "Finland", "🇫🇮", "en"],
  ["Noah Becker", "Tyskland", "🇩🇪", "de"],
  ["Ava Thompson", "Australia", "🇦🇺", "en"],
  ["Tom Wilson", "USA", "🇺🇸", "en"],
];

const palette = ["#22426d", "#386db2", "#b2701f", "#7c5cff", "#d4912a", "#3f8f89", "#124a48", "#5b6b69"];

export const guests: Guest[] = guestSeeds.map(([name, country, flag, language], i) => {
  const r = rng(1000 + i);
  const slug = name.toLowerCase().replace(/[^a-z]+/g, ".");
  const stays = 1 + Math.floor(r() * 4);
  return {
    id: `g${i + 1}`,
    name,
    email: `${slug}@eksempel.no`,
    phone: `+${[47, 49, 46, 1, 33, 47, 45, 44, 31, 47][i % 10]} ${Math.floor(r() * 900 + 100)} ${Math.floor(r() * 90 + 10)} ${Math.floor(r() * 900 + 100)}`,
    country,
    flag,
    language,
    avatar: palette[i % palette.length],
    stays,
    totalSpent: 0,
    tags: [
      ...(stays > 2 ? ["Stamgjest"] : []),
      ...(r() > 0.7 ? ["Familie"] : []),
      ...(r() > 0.8 ? ["Hund"] : []),
      ...(r() > 0.85 ? ["Bedrift"] : []),
    ],
    rating: Math.round((4.2 + r() * 0.8) * 10) / 10,
  };
});

const channelWeights: [ChannelId, number][] = [
  ["airbnb", 0.44],
  ["booking", 0.3],
  ["direct", 0.12],
  ["vrbo", 0.07],
  ["expedia", 0.05],
  ["google", 0.02],
];

const channelFeeRate: Record<ChannelId, number> = {
  airbnb: 0.03,
  booking: 0.15,
  vrbo: 0.08,
  expedia: 0.18,
  google: 0.0,
  direct: 0.0,
};

function pickChannel(r: () => number, allowed: ChannelId[]): ChannelId {
  for (let tries = 0; tries < 10; tries++) {
    let x = r();
    for (const [c, w] of channelWeights) {
      x -= w;
      if (x <= 0) {
        if (allowed.includes(c)) return c;
        break;
      }
    }
  }
  return allowed[0];
}

/** Sesongfaktor: vinter for ski/nordlys, sommer for fjord og by. */
export function seasonFactor(p: Property, d: Date) {
  const m = d.getMonth();
  const winter = [11, 0, 1, 2, 3].includes(m);
  const summer = [5, 6, 7].includes(m);
  const weekend = [5, 6].includes(d.getDay());
  let f = 1;
  if (p.city === "Trysil" || p.city === "Øyer") f = winter ? 1.35 : summer ? 0.8 : 0.85;
  else if (p.city === "Tromsø") f = winter ? 1.4 : summer ? 1.05 : 0.85;
  else if (p.city === "Reine") f = summer ? 1.4 : m === 2 || m === 1 ? 1.1 : 0.85;
  else if (p.city === "Balestrand") f = summer ? 1.45 : winter ? 0.8 : 1;
  else f = summer ? 1.2 : m === 11 ? 1.1 : 1;
  if (weekend) f *= 1.18;
  // jul og nyttår
  if (m === 11 && d.getDate() >= 22) f *= 1.25;
  return f;
}

export function nightlyRate(p: Property, d: Date) {
  return Math.round((p.baseRate * seasonFactor(p, d)) / 50) * 50;
}

function buildBookings(): Booking[] {
  const list: Booking[] = [];
  let n = 0;
  properties.forEach((p, pi) => {
    const r = rng(42 + pi * 97);
    let cursor = addDays(today, -28 + Math.floor(r() * 4));
    const end = addDays(today, 75);
    while (cursor < end) {
      const gap = r() < 0.55 ? 0 : 1 + Math.floor(r() * (r() < 0.8 ? 3 : 7));
      const checkIn = addDays(cursor, gap);
      const nights = p.type === "Leilighet" ? 2 + Math.floor(r() * 4) : 3 + Math.floor(r() * 5);
      const checkOut = addDays(checkIn, nights);
      if (differenceInCalendarDays(checkIn, today) > 45 && r() < 0.45) {
        cursor = addDays(checkOut, 2 + Math.floor(r() * 6));
        continue;
      }
      const channel = pickChannel(r, p.channels);
      const g = guests[(pi * 7 + n * 3) % guests.length];
      let acc = 0;
      for (let i = 0; i < nights; i++) acc += nightlyRate(p, addDays(checkIn, i));
      const fee = Math.round(acc * channelFeeRate[channel]);
      const taxes = p.country === "Norge" ? 0 : Math.round(acc * 0.12);
      const total = acc + p.cleaningFee + taxes;
      const startsIn = differenceInCalendarDays(checkIn, today);
      const endsIn = differenceInCalendarDays(checkOut, today);
      let status: Booking["status"] = "bekreftet";
      if (endsIn <= 0) status = "fullført";
      else if (startsIn <= 0) status = "innsjekket";
      else if (r() < 0.05) status = "forespørsel";
      else if (r() < 0.03) status = "avbestilt";
      const created = addDays(checkIn, -Math.floor(5 + r() * 70));
      list.push({
        id: `b${++n}`,
        code: `FJ-${(4821 + n * 37).toString(36).toUpperCase()}`,
        propertyId: p.id,
        guestId: g.id,
        channel,
        checkIn,
        checkOut,
        nights,
        adults: Math.max(1, Math.min(p.maxGuests, 1 + Math.floor(r() * p.maxGuests))),
        children: r() < 0.35 ? 1 + Math.floor(r() * 2) : 0,
        status,
        accommodation: acc,
        cleaningFee: p.cleaningFee,
        channelFee: fee,
        taxes,
        total,
        paid: status === "forespørsel" ? 0 : startsIn > 30 && channel === "direct" ? Math.round(total * 0.3) : total,
        createdAt: created,
        notes: r() < 0.25 ? ["Kommer sent, ca. kl 22", "Har med hund", "Feirer bryllupsdag", "Trenger barneseng", "Ønsker tidlig innsjekk"][Math.floor(r() * 5)] : undefined,
      });
      cursor = checkOut;
    }
  });
  return list.sort((a, b) => +a.checkIn - +b.checkIn);
}

export const bookings: Booking[] = buildBookings();

for (const g of guests) {
  g.totalSpent = bookings.filter((b) => b.guestId === g.id && b.status !== "avbestilt").reduce((s, b) => s + b.total, 0);
}

export const getProperty = (id: string) => properties.find((p) => p.id === id)!;
export const getGuest = (id: string) => guests.find((g) => g.id === id)!;
export const getBooking = (id: string) => bookings.find((b) => b.id === id);
export const activeBookings = bookings.filter((b) => b.status !== "avbestilt");

export const arrivalsOn = (d: Date) =>
  activeBookings.filter((b) => differenceInCalendarDays(b.checkIn, d) === 0);
export const departuresOn = (d: Date) =>
  activeBookings.filter((b) => differenceInCalendarDays(b.checkOut, d) === 0);
export const staysOn = (d: Date) =>
  activeBookings.filter((b) => b.checkIn <= d && b.checkOut > d);

// --- Samtaler -----------------------------------------------------------------

const upcoming = activeBookings.filter((b) => differenceInCalendarDays(b.checkIn, today) >= -2 && differenceInCalendarDays(b.checkIn, today) <= 14);

const convoTemplates: { topic: string; priority: Conversation["priority"]; msgs: [string, string?][] }[] = [
  {
    topic: "Tidlig innsjekk",
    priority: "høy",
    msgs: [["Hei! Vi lander tidlig på fredag. Er det mulig å sjekke inn rundt kl 12 i stedet for 16?"]],
  },
  {
    topic: "Parkering og elbil",
    priority: "normal",
    msgs: [
      ["Hi! Is there parking at the property, and can we charge our Tesla there?", "Hei! Er det parkering ved eiendommen, og kan vi lade Teslaen vår der?"],
    ],
  },
  {
    topic: "Nordlys",
    priority: "normal",
    msgs: [
      ["Hallo! Wie stehen die Chancen, Nordlichter zu sehen? Und habt ihr Tipps für Touren?", "Hei! Hvor store er sjansene for å se nordlys? Og har dere tips til turer?"],
    ],
  },
  {
    topic: "Wi-Fi fungerer ikke",
    priority: "høy",
    msgs: [["Hei, internettet har vært nede siden i morges. Vi må jobbe litt i dag, kan noen se på det?"]],
  },
  {
    topic: "Hund",
    priority: "normal",
    msgs: [["Hej! Får vi ta med vår lilla hund? Hon är väldigt lugn 🐶", "Hei! Får vi ta med den lille hunden vår? Hun er veldig rolig 🐶"]],
  },
  {
    topic: "Takk for oppholdet",
    priority: "lav",
    msgs: [["Tusen takk for et fantastisk opphold! Badstua var helt perfekt. Vi kommer gjerne tilbake til vinteren."]],
  },
  {
    topic: "Ved og badstue",
    priority: "normal",
    msgs: [["Hei! Er det ved til peisen og badstua inkludert, eller må vi kjøpe selv?"]],
  },
  {
    topic: "Avbestilling",
    priority: "høy",
    msgs: [["Hi, unfortunately my daughter got sick. What are our options if we need to cancel or move the dates?", "Hei, dessverre ble datteren min syk. Hvilke muligheter har vi hvis vi må avbestille eller flytte datoene?"]],
  },
  {
    topic: "Barneseng",
    priority: "lav",
    msgs: [["Hei, har dere barneseng og barnestol tilgjengelig? Vi har med en på 1 år."]],
  },
  {
    topic: "Utsjekk",
    priority: "lav",
    msgs: [["Bonjour ! Pouvons-nous laisser nos bagages après le départ ? Notre train est à 17h.", "Hei! Kan vi la bagasjen stå etter utsjekk? Toget vårt går kl 17."]],
  },
];

export const conversations: Conversation[] = convoTemplates.map((t, i) => {
  const b = upcoming[(i * 3) % upcoming.length];
  const p = getProperty(b.propertyId);
  const g = getGuest(b.guestId);
  const at = new Date(Date.now() - (i * 47 + 6) * 60_000);
  const base = [
    {
      id: `m${i}-0`,
      from: "system" as const,
      text: `Booking bekreftet via ${channelName(b.channel)} · ${b.nights} netter på ${p.name}`,
      at: b.createdAt,
    },
    {
      id: `m${i}-1`,
      from: "ai" as const,
      text: `Hei ${g.name.split(" ")[0]}! Takk for bookingen hos ${p.nickname}. Vi gleder oss til å ha deg her. Innsjekk er fra kl ${p.checkInTime}, og du får dørkoden på SMS dagen før ankomst.`,
      at: addDays(b.createdAt, 0),
    },
  ];
  return {
    id: `c${i + 1}`,
    bookingId: b.id,
    guestId: g.id,
    channel: b.channel,
    unread: i < 5,
    priority: t.priority,
    topic: t.topic,
    messages: [
      ...base,
      ...t.msgs.map(([text, translated], j) => ({
        id: `m${i}-g${j}`,
        from: "guest" as const,
        text,
        translated,
        at,
      })),
    ],
  };
});

// --- Oppgaver ------------------------------------------------------------------

export const tasks: Task[] = (() => {
  const list: Task[] = [];
  let n = 0;
  for (let d = -1; d <= 7; d++) {
    const day = addDays(today, d);
    for (const b of departuresOn(day)) {
      const p = getProperty(b.propertyId);
      const next = activeBookings.find((x) => x.propertyId === p.id && differenceInCalendarDays(x.checkIn, day) === 0);
      list.push({
        id: `t${++n}`,
        title: `Utvask etter ${getGuest(b.guestId).name.split(" ")[0]}`,
        type: "Vask",
        propertyId: p.id,
        bookingId: b.id,
        assignee: p.cleaner,
        due: day,
        status: d < 0 ? "done" : d === 0 ? (n % 2 ? "doing" : "todo") : "todo",
        priority: next ? "høy" : "normal",
        checklist: [
          { label: "Skift sengetøy og håndklær", done: d < 0 },
          { label: "Vask bad og kjøkken", done: d < 0 },
          { label: "Støvsug og vask gulv", done: d < 0 },
          { label: "Fyll på kaffe, toalettpapir og såpe", done: d < 0 },
          { label: "Ta bilder til rapport", done: false },
        ],
        autoCreated: true,
        cost: Math.round(p.cleaningFee * 0.75),
      });
    }
  }
  const manual: Omit<Task, "id">[] = [
    { title: "Brøyte innkjørsel før ankomst", type: "Brøyting", propertyId: "p4", assignee: "Ahmed Saleh", due: addDays(today, 1), status: "todo", priority: "høy", checklist: [{ label: "Brøyt innkjørsel", done: false }, { label: "Strø trapp", done: false }], cost: 600 },
    { title: "Wi-Fi-ruter må startes på nytt", type: "Vedlikehold", propertyId: "p2", assignee: "Ahmed Saleh", due: today, status: "doing", priority: "høy", checklist: [{ label: "Restart ruter", done: true }, { label: "Kontakt Telenor hvis fortsatt nede", done: false }] },
    { title: "Fyll ved i badstua", type: "Påfyll", propertyId: "p1", assignee: "Ahmed Saleh", due: addDays(today, 2), status: "todo", priority: "normal", checklist: [{ label: "Hent 2 sekker ved", done: false }], cost: 450 },
    { title: "Kvartalsinspeksjon", type: "Inspeksjon", propertyId: "p6", assignee: "Embrik", due: addDays(today, 4), status: "todo", priority: "lav", checklist: [{ label: "Røykvarslere", done: false }, { label: "Brannslukker", done: false }, { label: "Boblebad-filter", done: false }] },
    { title: "Bytt batteri i smartlås", type: "Vedlikehold", propertyId: "p7", assignee: "Ahmed Saleh", due: addDays(today, 3), status: "todo", priority: "normal", checklist: [{ label: "4x AA-batterier", done: false }] },
    { title: "Møt gjester med nøkkel", type: "Innsjekk", propertyId: "p5", assignee: "Sophie Klein", due: addDays(today, 1), status: "todo", priority: "normal", checklist: [{ label: "Vis kajakk og redningsvester", done: false }] },
    { title: "Lekker kran på badet", type: "Vedlikehold", propertyId: "p3", assignee: "Ikke tildelt", due: addDays(today, 1), status: "todo", priority: "normal", checklist: [{ label: "Sjekk pakning", done: false }, { label: "Bytt pakning eller ring rørlegger", done: false }] },
    { title: "Hovedrengjøring før sesong", type: "Vask", propertyId: "p6", assignee: "Ikke tildelt", due: addDays(today, 3), status: "todo", priority: "normal", checklist: [{ label: "Vask vinduer innvendig", done: false }, { label: "Rens ventiler", done: false }, { label: "Vask kjøkkenskap", done: false }], cost: 1800 },
    { title: "Sjekk røykvarslere", type: "Inspeksjon", propertyId: "p2", assignee: "Ikke tildelt", due: addDays(today, 5), status: "todo", priority: "lav", checklist: [{ label: "Test alle røykvarslere", done: false }] },
    { title: "Rens boblebad", type: "Vedlikehold", propertyId: "p4", assignee: "Ahmed Saleh", due: addDays(today, -1), status: "done", priority: "normal", checklist: [{ label: "Bytt filter", done: true }, { label: "Klor-test", done: true }], cost: 350 },
  ];
  manual.forEach((m) => list.push({ ...m, id: `t${++n}` }));
  return list;
})();

// --- Anmeldelser ---------------------------------------------------------------

const reviewTexts: [number, string][] = [
  [5, "Helt magisk sted! Utsikten fra stua er ubeskrivelig, og hytta var skinnende ren. Badstua etter en dag på fjorden var et høydepunkt."],
  [5, "Perfect location and super quick replies from the host. Check-in with the smart lock was seamless."],
  [4, "Veldig fin leilighet, men litt lytt mot gata på natta. Ellers alt som beskrevet."],
  [5, "Vi så nordlyset tre netter på rad fra boblebadet. Beste ferien noensinne!"],
  [3, "Nice cabin, but the Wi-Fi was unstable and we needed it for work. Host fixed it the next day."],
  [5, "Ren, koselig og alt vi trengte. Barna elsket kajakkene."],
  [4, "Great stay overall. Would have loved more kitchen basics like oil and spices."],
  [5, "Fantastisk vertskap og en hytte som overgikk forventningene. Kommer garantert tilbake!"],
];

export const reviews: Review[] = bookings
  .filter((b) => b.status === "fullført")
  .slice(-reviewTexts.length)
  .map((b, i) => ({
    id: `r${i + 1}`,
    bookingId: b.id,
    propertyId: b.propertyId,
    guestId: b.guestId,
    channel: b.channel === "direct" ? "google" : b.channel,
    rating: reviewTexts[i][0],
    text: reviewTexts[i][1],
    at: addDays(b.checkOut, 2),
    response: i % 3 === 0 ? "Tusen takk for fine ord! Det var en glede å ha dere hos oss – velkommen tilbake." : undefined,
    categories: [
      { label: "Renhold", score: Math.min(5, reviewTexts[i][0] + (i % 2)) },
      { label: "Kommunikasjon", score: 5 },
      { label: "Beliggenhet", score: 5 },
      { label: "Verdi", score: Math.max(3, reviewTexts[i][0] - (i % 2)) },
    ],
  }))
  .reverse();

// --- Økonomi -------------------------------------------------------------------

export const monthlyRevenue = Array.from({ length: 12 }, (_, i) => {
  const d = startOfMonth(subMonths(today, 11 - i));
  const r = rng(500 + d.getMonth());
  const m = d.getMonth();
  const season = [1.1, 1.15, 1.1, 0.95, 0.75, 1.05, 1.35, 1.3, 0.9, 0.75, 0.8, 1.2][m];
  const revenue = Math.round((430_000 + r() * 70_000) * season);
  return {
    month: d,
    revenue,
    lastYear: Math.round(revenue * (0.78 + r() * 0.12)),
    occupancy: Math.min(97, Math.round(58 + season * 22 + r() * 6)),
    adr: Math.round(2200 + season * 700 + r() * 200),
  };
});

export const expenses: Expense[] = [
  { id: "e1", date: addDays(today, -2), propertyId: "p4", category: "Renhold", description: "Sparkle Cleaning – faktura uke 49", amount: 8400 },
  { id: "e2", date: addDays(today, -4), propertyId: "p1", category: "Strøm", description: "Tibber – november", amount: 3120 },
  { id: "e3", date: addDays(today, -6), propertyId: "p6", category: "Vedlikehold", description: "Ny pumpe boblebad", amount: 6900 },
  { id: "e4", date: addDays(today, -8), propertyId: "p2", category: "Forbruksvarer", description: "Kaffe, såpe, toalettpapir", amount: 1240 },
  { id: "e5", date: addDays(today, -9), propertyId: "p7", category: "Brøyting", description: "Brøyting desember", amount: 1800 },
  { id: "e6", date: addDays(today, -12), propertyId: "p5", category: "Linservice", description: "Sengetøy og håndklær", amount: 2650 },
  { id: "e7", date: addDays(today, -15), propertyId: "p3", category: "Fellesutgifter", description: "Felleskostnader desember", amount: 3900 },
];

export function channelName(c: ChannelId) {
  return {
    airbnb: "Airbnb",
    booking: "Booking.com",
    vrbo: "Vrbo",
    expedia: "Expedia",
    google: "Google",
    direct: "Direktebooking",
  }[c];
}

export const channelColor: Record<ChannelId, string> = {
  airbnb: "#FF5A5F",
  booking: "#1A4FA3",
  vrbo: "#245ABC",
  expedia: "#2b3a8c",
  google: "#34A853",
  direct: "#22426d",
};

export { channelFeeRate };
