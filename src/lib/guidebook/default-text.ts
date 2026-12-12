/**
 * Teksten i forslaget til ny gjesteguide, på språket verten bruker i dashbordet.
 * Dette er startinnhold verten retter på og eier selv (ikke UI-tekst). Norsk er fasiten.
 * Nødnumrene følger språket: norsk guide har norske numre, de andre 112 og landets egne.
 */
import type { Locale } from "@/i18n/config";

export interface GuideDefaultText {
  title: (property: string) => string;
  intro: (city: string | null) => string;
  amenities: (list: string) => string;
  welcome: [title: string, body: (property: string) => string];
  arrival: [title: string, body: (time: string, lock: string | null) => string];
  wifi: [title: string, body: string];
  rules: [title: string, body: string];
  parking: [title: string, body: string];
  checkout: [title: string, body: (time: string) => string];
  tips: [title: string, body: (city: string | null) => string];
  tipItems: { name: string; category: string; description: string }[];
  emergency: [title: string, body: (host: string, phone: string | null) => string];
}

const nb: GuideDefaultText = {
  title: (p) => `Velkommen til ${p}`,
  intro: (city) => `Her finner du alt du trenger for oppholdet: innsjekk, Wi-Fi, husregler og våre beste tips i ${city ?? "området"}.`,
  amenities: (list) => `\n\nHer finner du blant annet: ${list}.`,
  welcome: ["Velkommen", (p) => `Så hyggelig at du har valgt ${p}! Vi håper du får et flott opphold. Ta gjerne kontakt hvis det er noe du lurer på.`],
  arrival: ["Ankomst og innsjekk", (time, lock) => `Innsjekk er fra kl. ${time}.${lock ? ` Døra har ${lock}, og koden får du på SMS dagen før ankomst.` : " Du får beskjed om nøkkel dagen før ankomst."}`],
  wifi: ["Wi-Fi og utstyr", "Nettverksnavn og passord står øverst i guiden. Ruteren står i stua. Hvis nettet faller ut, trekk ut strømmen i 30 sekunder."],
  rules: ["Husregler", "Ingen røyking innendørs.\nIngen fester eller arrangementer.\nRo i huset etter kl. 23.\nKjæledyr bare etter avtale.\nVær snill med naboene, og ta med deg søppelet ut."],
  parking: ["Parkering og transport", "Gratis parkering rett ved eiendommen."],
  checkout: ["Utsjekk", (time) => `Utsjekk er senest kl. ${time}.\nStart oppvaskmaskinen og ta med søppelet ut.\nLegg brukte håndklær i badekaret.\nLås døra og legg nøkkelen der du fant den.`],
  tips: ["Tips i nærområdet", (city) => `Våre favoritter i ${city ?? "nærområdet"}.`],
  tipItems: [
    { name: "Nærmeste dagligvarebutikk", category: "Butikk", description: "Legg inn navn og åpningstider." },
    { name: "Favorittrestaurant", category: "Restaurant", description: "Hva bør gjestene bestille?" },
    { name: "Fin tur", category: "Tur", description: "Hvor lang er den, og hvor starter den?" },
  ],
  emergency: ["Nødnummer og kontakt", (host, phone) => `Brann 110 · Politi 112 · Ambulanse 113 · Legevakt 116 117\n\nVert: ${host}${phone ? `, ${phone}` : ""}`],
};

const sv: GuideDefaultText = {
  title: (p) => `Välkommen till ${p}`,
  intro: (city) => `Här hittar du allt du behöver för vistelsen: incheckning, wifi, husregler och våra bästa tips i ${city ?? "området"}.`,
  amenities: (list) => `\n\nHär finns bland annat: ${list}.`,
  welcome: ["Välkommen", (p) => `Vad roligt att du har valt ${p}! Vi hoppas att du får en fin vistelse. Hör gärna av dig om du undrar över något.`],
  arrival: ["Ankomst och incheckning", (time, lock) => `Incheckning är från kl. ${time}.${lock ? ` Dörren har ${lock}, och koden får du via SMS dagen före ankomst.` : " Du får besked om nyckel dagen före ankomst."}`],
  wifi: ["Wifi och utrustning", "Nätverksnamn och lösenord står överst i guiden. Routern står i vardagsrummet. Om nätet slutar fungera, dra ur strömmen i 30 sekunder."],
  rules: ["Husregler", "Ingen rökning inomhus.\nInga fester eller evenemang.\nLugnt i huset efter kl. 23.\nHusdjur bara efter överenskommelse.\nVisa hänsyn till grannarna, och ta med soporna ut."],
  parking: ["Parkering och transport", "Gratis parkering precis vid boendet."],
  checkout: ["Utcheckning", (time) => `Utcheckning är senast kl. ${time}.\nStarta diskmaskinen och ta med soporna ut.\nLägg använda handdukar i badkaret.\nLås dörren och lägg nyckeln där du hittade den.`],
  tips: ["Tips i närområdet", (city) => `Våra favoriter i ${city ?? "närområdet"}.`],
  tipItems: [
    { name: "Närmaste livsmedelsbutik", category: "Butik", description: "Lägg in namn och öppettider." },
    { name: "Favoritrestaurang", category: "Restaurang", description: "Vad bör gästerna beställa?" },
    { name: "Fin promenad", category: "Utflykt", description: "Hur lång är den, och var börjar den?" },
  ],
  emergency: ["Nödnummer och kontakt", (host, phone) => `Nödnummer 112 · Sjukvårdsrådgivning 1177\n\nVärd: ${host}${phone ? `, ${phone}` : ""}`],
};

const da: GuideDefaultText = {
  title: (p) => `Velkommen til ${p}`,
  intro: (city) => `Her finder du alt, du har brug for til opholdet: indtjekning, wifi, husregler og vores bedste tips i ${city ?? "området"}.`,
  amenities: (list) => `\n\nHer finder du blandt andet: ${list}.`,
  welcome: ["Velkommen", (p) => `Hvor er det dejligt, at du har valgt ${p}! Vi håber, du får et godt ophold. Kontakt os endelig, hvis du er i tvivl om noget.`],
  arrival: ["Ankomst og indtjekning", (time, lock) => `Indtjekning er fra kl. ${time}.${lock ? ` Døren har ${lock}, og koden får du på sms dagen før ankomst.` : " Du får besked om nøgle dagen før ankomst."}`],
  wifi: ["Wifi og udstyr", "Netværksnavn og adgangskode står øverst i guiden. Routeren står i stuen. Hvis nettet falder ud, så træk strømmen ud i 30 sekunder."],
  rules: ["Husregler", "Ingen rygning indendørs.\nIngen fester eller arrangementer.\nRo i huset efter kl. 23.\nKæledyr kun efter aftale.\nTag hensyn til naboerne, og tag affaldet med ud."],
  parking: ["Parkering og transport", "Gratis parkering lige ved ejendommen."],
  checkout: ["Udtjekning", (time) => `Udtjekning er senest kl. ${time}.\nStart opvaskemaskinen, og tag affaldet med ud.\nLæg brugte håndklæder i badekarret.\nLås døren, og læg nøglen, hvor du fandt den.`],
  tips: ["Tips i nærområdet", (city) => `Vores favoritter i ${city ?? "nærområdet"}.`],
  tipItems: [
    { name: "Nærmeste dagligvarebutik", category: "Butik", description: "Skriv navn og åbningstider." },
    { name: "Yndlingsrestaurant", category: "Restaurant", description: "Hvad bør gæsterne bestille?" },
    { name: "God gåtur", category: "Tur", description: "Hvor lang er den, og hvor starter den?" },
  ],
  emergency: ["Nødnumre og kontakt", (host, phone) => `Alarm 112 · Politi 114\n\nVært: ${host}${phone ? `, ${phone}` : ""}`],
};

const fi: GuideDefaultText = {
  title: (p) => `Tervetuloa: ${p}`,
  intro: (city) => `Täältä löydät kaiken oleskeluun tarvittavan: sisäänkirjautumisen, wifin, talon säännöt ja parhaat vinkkimme${city ? ` (${city})` : ""}.`,
  amenities: (list) => `\n\nKäytössäsi on muun muassa: ${list}.`,
  welcome: ["Tervetuloa", (p) => `Hienoa, että valitsit kohteen ${p}! Toivottavasti viihdyt. Ota yhteyttä, jos sinulla on kysyttävää.`],
  arrival: ["Saapuminen ja sisäänkirjautuminen", (time, lock) => `Sisäänkirjautuminen alkaa klo ${time}.${lock ? ` Ovessa on ${lock}, ja saat koodin tekstiviestillä saapumista edeltävänä päivänä.` : " Saat tiedon avaimesta saapumista edeltävänä päivänä."}`],
  wifi: ["Wifi ja varusteet", "Verkon nimi ja salasana ovat oppaan alussa. Reititin on olohuoneessa. Jos verkko katkeaa, irrota virtajohto 30 sekunniksi."],
  rules: ["Talon säännöt", "Sisällä ei saa tupakoida.\nEi juhlia tai tilaisuuksia.\nHiljaisuus klo 23 jälkeen.\nLemmikit vain sopimuksen mukaan.\nHuomioi naapurit ja vie roskat ulos."],
  parking: ["Pysäköinti ja liikenne", "Ilmainen pysäköinti aivan kohteen vieressä."],
  checkout: ["Uloskirjautuminen", (time) => `Uloskirjautuminen on viimeistään klo ${time}.\nKäynnistä astianpesukone ja vie roskat ulos.\nJätä käytetyt pyyhkeet kylpyammeeseen.\nLukitse ovi ja jätä avain sinne, mistä löysit sen.`],
  tips: ["Lähialueen vinkit", (city) => `Suosikkimme${city ? ` (${city})` : " lähialueella"}.`],
  tipItems: [
    { name: "Lähin ruokakauppa", category: "Kauppa", description: "Lisää nimi ja aukioloajat." },
    { name: "Suosikkiravintola", category: "Ravintola", description: "Mitä vieraiden kannattaa tilata?" },
    { name: "Hieno retki", category: "Retki", description: "Kuinka pitkä se on, ja mistä se alkaa?" },
  ],
  emergency: ["Hätänumerot ja yhteystiedot", (host, phone) => `Hätänumero 112 · Päivystysapu 116 117\n\nIsäntä: ${host}${phone ? `, ${phone}` : ""}`],
};

const en: GuideDefaultText = {
  title: (p) => `Welcome to ${p}`,
  intro: (city) => `Here you'll find everything you need for your stay: check-in, wifi, house rules and our best tips in ${city ?? "the area"}.`,
  amenities: (list) => `\n\nAmong other things, you'll find: ${list}.`,
  welcome: ["Welcome", (p) => `We're so glad you chose ${p}! We hope you have a great stay. Do get in touch if you have any questions.`],
  arrival: ["Arrival and check-in", (time, lock) => `Check-in is from ${time}.${lock ? ` The door has ${lock}, and you'll get the code by text message the day before arrival.` : " You'll hear from us about the key the day before arrival."}`],
  wifi: ["Wifi and equipment", "The network name and password are at the top of the guide. The router is in the living room. If the connection drops, unplug it for 30 seconds."],
  rules: ["House rules", "No smoking indoors.\nNo parties or events.\nQuiet in the house after 11 pm.\nPets only by agreement.\nBe considerate of the neighbours, and take the rubbish out with you."],
  parking: ["Parking and transport", "Free parking right by the property."],
  checkout: ["Check-out", (time) => `Check-out is by ${time} at the latest.\nStart the dishwasher and take the rubbish out.\nLeave used towels in the bathtub.\nLock the door and put the key back where you found it.`],
  tips: ["Local tips", (city) => `Our favourites in ${city ?? "the local area"}.`],
  tipItems: [
    { name: "Nearest grocery shop", category: "Shop", description: "Add the name and opening hours." },
    { name: "Favourite restaurant", category: "Restaurant", description: "What should guests order?" },
    { name: "A nice walk", category: "Walk", description: "How long is it, and where does it start?" },
  ],
  emergency: ["Emergency numbers and contact", (host, phone) => `Emergency 112\n\nHost: ${host}${phone ? `, ${phone}` : ""}`],
};

export const GUIDE_DEFAULT_TEXT: Record<Locale, GuideDefaultText> = { nb, sv, da, fi, en };
