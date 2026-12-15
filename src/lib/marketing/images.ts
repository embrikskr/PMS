/**
 * Midlertidige bilder fra Unsplash (Unsplash-lisensen: gratis til kommersiell bruk,
 * kreditering ikke påkrevd, men vi viser den på /om-oss#bildekreditt).
 * Byttes ut med egne bilder av kundehytter når vi har dem.
 */
export type Photo = { src: string; alt: string; credit: string; page: string };

const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=75`;

export const photos = {
  fjordCabins: {
    src: u("photo-1792273879698-35387f47a4da"),
    alt: "Hytter på svaberg ved en norsk fjord",
    credit: "snap wander",
    page: "https://unsplash.com/photos/opqG0UkQT1I",
  },
  stiltHouse: {
    src: u("photo-1780682736698-5fe4c023d506"),
    alt: "Rødt hus på påler over en stille fjord med fjell",
    credit: "Danny Rienecker",
    page: "https://unsplash.com/photos/zFvY4nanaDI",
  },
  rorbuer: {
    src: u("photo-1780558030135-967048764e01"),
    alt: "Røde rorbuer som speiler seg i klart fjordvann",
    credit: "Danny Rienecker",
    page: "https://unsplash.com/photos/0ZFrZ7b6aMc",
  },
  lofotenCabin: {
    src: u("photo-1780558030008-b733d02d71a8"),
    alt: "Rød hytte ved en bekk i Lofoten",
    credit: "Danny Rienecker",
    page: "https://unsplash.com/photos/LFindq-KkDY",
  },
  auroraCabin: {
    src: u("photo-1643874626341-86b9b950a675"),
    alt: "Hytte i snø med nordlys på himmelen",
    credit: "Hendrik Morkel",
    page: "https://unsplash.com/photos/wKZWT6rHjYQ",
  },
  snowCabin: {
    src: u("photo-1795113084265-d2657bee952c"),
    alt: "Hytte med lys i vinduet i snøen",
    credit: "Christoph Nolte",
    page: "https://unsplash.com/photos/bOMXuzwj14M",
  },
  bedroom: {
    src: u("photo-1724582586413-6b69e1c94a17"),
    alt: "Lyst soverom med seng og bord",
    credit: "Prydumano Design",
    page: "https://unsplash.com/photos/qPHpk6G9nik",
  },
  armchair: {
    src: u("photo-1779801833909-bf9824b14e86"),
    alt: "Lenestol med pledd i sollys",
    credit: "Tuaans",
    page: "https://unsplash.com/photos/ikyvN2DS0fA",
  },
  hostLaptop: {
    src: u("photo-1758874384232-cfa79a5babf1"),
    alt: "Smilende kvinne som jobber på laptop ved et skrivebord",
    credit: "Vitaly Gariev",
    page: "https://unsplash.com/photos/s3hlZ-gdfdQ",
  },
  workspace: {
    src: u("photo-1488751045188-3c55bbf9a3fa"),
    alt: "Person som jobber på laptop i et arbeidsrom",
    credit: "Andrew Neel",
    page: "https://unsplash.com/photos/QLqNalPe0RA",
  },
  copenhagen: {
    src: u("photo-1531041233226-c8a14aea8f71"),
    alt: "Fargerike bygårder i København",
    credit: "Anton Karatkevich",
    page: "https://unsplash.com/photos/RaRnuPiLHmc",
  },
  fireplace: {
    src: u("photo-1631684113153-15c584212053"),
    alt: "Stue med peis ved siden av et stort vindu",
    credit: "Hans",
    page: "https://unsplash.com/photos/wD4lm_XTrpU",
  },
  modernLiving: {
    src: u("photo-1755264785187-021213668e14"),
    alt: "Moderne stue med hengende peis og store vinduer",
    credit: "Clay Banks",
    page: "https://unsplash.com/photos/CqAkN-dg_-s",
  },
  team: {
    src: u("photo-1758518727477-3885839edee7"),
    alt: "Fire smilende kolleger i et moderne kontor",
    credit: "Vitaly Gariev",
    page: "https://unsplash.com/photos/khxA-NYntQ4",
  },
  redHouse: {
    src: u("photo-1707550283340-6f47c3343a13"),
    alt: "Rødt hus med fjell i bakgrunnen",
    credit: "Mylène Haudebourg",
    page: "https://unsplash.com/photos/N9U7T3eDx8w",
  },
  bedLaptop: {
    src: u("photo-1545239352-fe85b425f611"),
    alt: "Person på senga med laptop og kaffekopp",
    credit: "Sincerely Media",
    page: "https://unsplash.com/photos/o5Key-1HzaY",
  },
  harbourHouses: {
    src: u("photo-1776523787778-3c8e2cd8c3d5"),
    alt: "Hvite hus med røde tak som speiler seg i vannet",
    credit: "vatsa",
    page: "https://unsplash.com/photos/y62W4seltl8",
  },
  livingShelf: {
    src: u("photo-1772797583328-f83bc3f94f80"),
    alt: "Lys stue med trehyller, planter og spisebord",
    credit: "Puscas Adryan",
    page: "https://unsplash.com/photos/modern-living-room-with-natural-light-and-wooden-accents-2cfj0Y5ch00",
  },
  kitchenIsland: {
    src: u("photo-1759150712537-0e32b6c6a373"),
    alt: "Moderne kjøkken med kjøkkenøy og spisebord",
    credit: "Alina Tramontana",
    page: "https://unsplash.com/photos/modern-kitchen-island-with-bar-stools-and-dining-area-Uv2llANteFI",
  },
  sunnyBed: {
    src: u("photo-1765423587693-afd93c579a2d"),
    alt: "Nyoppredd seng med hvite puter i sollys",
    credit: "Dean Zhang",
    page: "https://unsplash.com/photos/a-neatly-made-hotel-bed-with-pillows-and-lamp-1EL9yeKl6fY",
  },
  airyLiving: {
    src: u("photo-1793891362426-ffe784f5d4d8"),
    alt: "Lys stue med høye vinduer og hvite gardiner",
    credit: "Alef Morais",
    page: "https://unsplash.com/photos/living-room-with-sheer-white-curtains-skHpcubWL94",
  },
  cityView: {
    src: u("photo-1649429710616-dad56ce9a076"),
    alt: "Leilighet med grønn sofa og utsikt over byen",
    credit: "sophie peng",
    page: "https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-HaP28Y3ZGSg",
  },
  heroNordic: {
    src: u("photo-1722942723829-eb13e2cbc67b"),
    alt: "Lys nordisk stue med plante og grå sofa",
    credit: "Alex Tyson",
    page: "https://unsplash.com/photos/z1orsBp9yfY",
  },
  heroKitchen: {
    src: u("photo-1781249144562-e15ab4c9f63c"),
    alt: "Lys, moderne leilighet med kjøkken og stue",
    credit: "Irena Oze",
    page: "https://unsplash.com/photos/8TuQa6evtog",
  },
  heroLiving: {
    src: u("photo-1781249144411-e6495e75e889"),
    alt: "Lys stue med grå sofa og store vinduer",
    credit: "Irena Oze",
    page: "https://unsplash.com/photos/VLFebTo4zcI",
  },
  heroPlant: {
    src: u("photo-1776673687936-65e63a5a3e05"),
    alt: "Lys stue med grå sofa og stor plante",
    credit: "Margo Evardson",
    page: "https://unsplash.com/photos/6Rc6qfJraLI",
  },
} satisfies Record<string, Photo>;

export type PhotoKey = keyof typeof photos;
