/** Tekstene på kanalsiden (/app/kanaler) og i e-postvarslene om dobbeltbooking og mislykket synk, på de fem språkene. */
import type { Locale } from "@/i18n/config";

const nb = {
  title: "Kanaler",
  loadFailed: "Kunne ikke hente kalenderkoblingene. Last siden på nytt. Hvis det fortsetter, ta kontakt med oss.",
  channels: {
    airbnb: {
      name: "Airbnb",
      steps: [
        "Åpne annonsen i Airbnb og gå til Kalender.",
        "Velg Tilgjengelighet og finn «Koble til kalendere».",
        "Velg «Eksporter kalender» og kopier lenken.",
      ],
      importAt: "Kalender → Tilgjengelighet → Koble til kalendere → Importer kalender",
    },
    booking: {
      name: "Booking.com",
      steps: [
        "Logg inn på ekstranettet til Booking.com og åpne Kalender.",
        "Velg «Synkroniser kalendere».",
        "Velg å eksportere kalenderen og kopier lenken.",
      ],
      importAt: "Kalender → Synkroniser kalendere → Legg til kalender (importer)",
    },
    vrbo: {
      name: "Vrbo",
      steps: ["Åpne kalenderen for annonsen i Vrbo.", "Finn valget for å importere og eksportere kalender.", "Kopier eksportlenken."],
      importAt: "Kalender → Importer og eksporter → Importer kalender",
    },
    other: {
      name: "Annen kalender",
      steps: ["Finn eksportlenken for kalenderen (iCal eller .ics) hos tjenesten.", "Kopier lenken. Den må begynne med https://."],
      importAt: "valget for å importere en kalender (iCal)",
    },
  },
  directChannel: "Direkte",
  removedCalendar: "Fjernet kalender",
  ago: {
    never: "aldri",
    justNow: "nå nettopp",
    min: (n: number) => `for ${n} min siden`,
    hours: (n: number) => `for ${n} t siden`,
    days: (n: number) => `for ${n} dager siden`,
  },
  copy: "Kopier",
  copied: "Kopiert",
  copyFailed: "Marker og kopier selv",
  networkError: "Fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen.",
  networkErrorShort: "Fikk ikke kontakt med serveren. Prøv igjen.",
  changes: (created: number, updated: number, cancelled: number) =>
    [created && `${created} nye`, updated && `${updated} endret`, cancelled && `${cancelled} fjernet`].filter(Boolean).join(", "),
  syncFailed: (failed: number, total: number, error: string | null) => `${failed} av ${total} kalendere kunne ikke hentes${error ? `: ${error}` : "."}`,
  syncNone: "Ingen kalendere å synke.",
  syncDone: (n: number, changes: string) => `Synket ${n} ${n === 1 ? "kalender" : "kalendere"}. ${changes ? `Endringer: ${changes}.` : "Ingen endringer."}`,
  removedOk: (removed: number) => `Kalenderen er fjernet.${removed ? ` ${removed} kommende opphold fra den er tatt ut av kalenderen din.` : ""}`,
  rotatedOk: "Ny adresse er laget. Husk å lime den inn hos kanalene, den gamle virker ikke lenger.",
  syncAll: "Synk alle nå",
  connect: "Koble til kalender",
  intro:
    "Kalenderkobling (iCal) synker bare hvilke datoer som er opptatt. Pris, gjestenavn og meldinger følger ikke med, og kanalene henter kalenderen din med forsinkelse (ofte en til tre timer), så en dobbeltbooking kan fortsatt skje hvis to gjester bestiller tett på hverandre.",
  demoNotice:
    "Demo: kalendere merket «Eksempel» er ikke ekte og hentes ikke fra Airbnb eller Booking.com. Du kan lime inn en ekte, offentlig iCal-adresse for å prøve. Alt nullstilles når serveren startes på nytt.",
  staleTitle: "Kalenderne er ikke synket på over 30 minutter",
  staleText: (ago: string) =>
    `Eldste kalender ble sist synket ${ago}. Vi har startet en synk nå. Hvis dette varselet står når du laster siden på nytt om et par minutter, kjører ikke den automatiske synken. Trykk «Synk alle nå» og gi oss beskjed.`,
  conflictsLabel: "Dobbeltbookinger",
  noOverlap: (ago: string) => `Ingen overlapp funnet mellom kalenderne. Sist synket ${ago}.`,
  noProperties: "Legg til en eiendom først. Deretter kan du koble kalendere fra Airbnb, Booking.com og Vrbo til den.",
  noCalendars: "Ingen kalendere koblet til. Bookinger fra Airbnb, Booking.com og andre kanaler vises ikke her før du kobler til kalenderen deres.",
  badgeExample: "Eksempel (demo)",
  badgeDirect: "Direkte kobling",
  badgeError: "Feil",
  badgeOk: "OK",
  badgeNotSynced: "Ikke synket ennå",
  badgeCheck: "Sjekk",
  lastSynced: (ago: string) => `Sist synket ${ago}`,
  noUpcoming: "ingen kommende opphold",
  upcoming: (reservations: number, blocks: number) =>
    `${reservations} kommende opphold${blocks ? ` og ${blocks} ${blocks === 1 ? "sperring" : "sperringer"}` : ""}`,
  attempts: (n: number) => ` (${n} forsøk på rad)`,
  lastAttempt: (ago: string) => ` Sist forsøkt ${ago}.`,
  errorLasts: "Så lenge feilen varer ser vi ikke nye bookinger fra denne kanalen.",
  syncNow: "Synk nå",
  remove: "Fjern",
  exportTitle: "Din kalender ut til kanalene",
  exportText:
    "Lim denne adressen inn hos Airbnb, Booking.com og andre kanaler. Da sperrer de datoene som er opptatt her, også direktebookinger og sperringer du legger inn selv. Uten dette går synken bare én vei.",
  exportAria: (name: string) => `Eksportadresse for ${name}`,
  exportAriaShort: "Eksportadresse",
  newAddress: "Lag ny adresse",
  exportSecret: "Adressen er hemmelig: alle som har den kan se hvilke datoer som er opptatt (ikke navn eller pris).",
  exportLocal: " Du kjører lokalt nå, så kanalene når ikke denne adressen før appen ligger på nett.",
  exportNoAccess: "Bare eier og administrator kan se og kopiere adressen.",
  missingUnits: (names: string) => `Kan ikke kobles til ennå (mangler utleieenhet): ${names}.`,
  logTitle: "Synklogg",
  logEmpty: "Ingen endringer er registrert ennå. Loggen viser synker som ga endringer eller feil.",
  logFirst: "Første synk, ingen opphold",
  channexTitle: "Direkte kanalkobling (Channex)",
  channexOn: "Slått på",
  channexEnabled: "Direkte kobling er slått på for denne installasjonen.",
  channexNone: "Ingen eiendommer er koblet ennå. Koblingen settes opp av oss sammen med deg.",
  channexCount: (n: number) =>
    `${n} ${n === 1 ? "eiendom er" : "eiendommer er"} koblet. Bookinger, priser og tilgjengelighet går da direkte, uten forsinkelsen i iCal.`,
  channexOff:
    "Direkte kobling mot Airbnb, Booking.com og Expedia med priser, gjestedata og oppdatering i løpet av sekunder er ikke tilgjengelig ennå. Inntil videre brukes kalenderkobling (iCal) som beskrevet over.",
  removeTitle: (channel: string) => `Fjerne kalenderen fra ${channel}?`,
  removeText: (property: string, upcoming: number) =>
    `${property}: vi slutter å hente denne kalenderen. ${
      upcoming > 0
        ? `${upcoming} kommende opphold og sperringer som kom fra den tas ut av kalenderen din, så datoene blir ledige hos deg.`
        : "Den har ingen kommende opphold hos deg."
    } Opphold som er over blir stående. Dine egne bookinger røres ikke.`,
  removeConfirm: "Fjern kalender",
  rotateTitle: "Lage ny eksportadresse?",
  rotateText: (name: string) =>
    `Den gamle adressen for ${name} slutter å virke med en gang. Kanaler som bruker den får ikke lenger oppdateringer før du har limt inn den nye adressen hos dem.`,
  conflict: {
    double: "Mulig dobbeltbooking",
    echo: "Samme datoer i to kalendere",
    overlap: (from: string, to: string, nights: number) => `Overlapp ${from} til ${to} (${nights} ${nights === 1 ? "natt" : "netter"}).`,
    range: (from: string, to: string) => `${from} til ${to}`,
    autoClear: "Varselet forsvinner av seg selv når et av oppholdene er flyttet eller avbestilt og kalenderne er synket.",
    viaDirect: "direkte kobling",
    viaCalendar: "kalender",
    localBlock: "Sperring lagt inn hos deg",
    ownerStay: "Eieropphold",
    directBooking: "Direktebooking",
    channelBooking: (channel: string) => `${channel}-booking`,
    adviceLocalBlock:
      "Du har sperret disse nettene hos deg, men en kanal har likevel en booking. Avgjør om gjesten kan komme, og flytt eller avbestill hos kanalen hvis ikke.",
    adviceEcho: "Datoene er helt like i to kalendere. Det kan være samme opphold vist to ganger, eller to ulike gjester. Åpne begge kanalene og sjekk.",
    adviceDouble:
      "To gjester kan ha booket de samme nettene. Åpne begge bookingene, behold den som ble bestilt først, og kontakt kundeservice hos den andre kanalen for å flytte eller avbestille uten gebyr.",
    adviceBookingCom:
      "Booking.com viser både bookinger og stengte datoer likt i kalenderen, så sjekk i Booking.com om dette er en ekte reservasjon.",
  },
  modal: {
    title: "Koble til kalender",
    close: "Lukk",
    pasteUrl: "Lim inn iCal-adressen fra kanalen.",
    connectedEmpty: "Kalenderen er koblet til. Den har ingen opphold akkurat nå.",
    found: (n: number) => `Fant ${n} opphold i kalenderen.`,
    foundDetail: (reservations: number, blocks: number) =>
      `${reservations} ${reservations === 1 ? "booking" : "bookinger"}${blocks ? ` og ${blocks} ${blocks === 1 ? "sperring" : "sperringer"}` : ""}. De ligger nå i kalenderen din og oppdateres automatisk.`,
    conflicts: (n: number) =>
      `${n === 1 ? "Ett opphold overlapper" : `${n} opphold overlapper`} med noe som allerede ligger i kalenderen din. Se varselet øverst på siden.`,
    nextStep: (channel: string) => `Neste steg: gi ${channel} din kalender`,
    nextStepText: (channel: string, importAt: string) =>
      `For at ${channel} skal sperre datoer som er opptatt hos deg, limer du inn denne adressen hos dem under ${importAt}. Menyene kan hete noe litt annet.`,
    done: "Ferdig",
    property: "Eiendom",
    channel: "Kanal",
    howTo: (channel: string | null) => `Slik finner du adressen${channel ? ` hos ${channel}` : ""}`,
    menusChange: (channel: string) => `Menyene hos ${channel} endrer seg av og til. Let etter «eksporter kalender» eller «iCal».`,
    urlLabel: "iCal-adresse fra kanalen",
    cancel: "Avbryt",
    fetching: "Henter kalenderen …",
    submit: "Koble til og hent",
  },
  /** Koder fra server actions på kanalsiden. */
  errors: {
    generic: "Noe gikk galt. Prøv igjen.",
    no_access: "Bare eier og administrator kan endre kalenderkoblinger.",
    not_signed_in: "Du må være innlogget.",
    pick_channel: "Velg en kanal.",
    property_not_found: "Fant ikke eiendommen.",
    property_no_unit: "Eiendommen mangler utleieenhet. Åpne eiendommen og lagre den først.",
    calendar_not_found: "Fant ikke kalenderen.",
  },
  /** Feil som lagres på norsk ved synk og tilkobling (nøkkelen er den norske teksten). */
  stored: {
    "Ukjent kanal": "Ukjent kanal",
    "Lim inn iCal-adressen fra kanalen.": "Lim inn iCal-adressen fra kanalen.",
    "Adressen er for lang.": "Adressen er for lang.",
    "Ugyldig lenke": "Ugyldig lenke",
    "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.":
      "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.",
    "Denne kalenderen er allerede koblet til eiendommen.": "Denne kalenderen er allerede koblet til eiendommen.",
    "Kunne ikke lese kalenderen.": "Kunne ikke lese kalenderen.",
    "Fant ikke kalenderen.": "Fant ikke kalenderen.",
    "Lenken må bruke https": "Lenken må bruke https",
    "Lenken må bruke https (begynne med https://)": "Lenken må bruke https (begynne med https://)",
    "Lenken peker til en intern adresse": "Lenken peker til en intern adresse",
    "Lenken kan ikke ha brukernavn/passord": "Lenken kan ikke ha brukernavn/passord",
    "Lenken kan ikke bruke en egen port": "Lenken kan ikke bruke en egen port",
    "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.": "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.",
    "Omdirigering uten mål": "Omdirigering uten mål",
    "Ingen respons": "Ingen respons",
    "For mange omdirigeringer": "For mange omdirigeringer",
    "Kalenderen er for stor": "Kalenderen er for stor",
    "Kanalen svarte ikke innen 15 sekunder": "Kanalen svarte ikke innen 15 sekunder",
    "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.": "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.",
    "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?": "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?",
    "Koblingen mangler iCal-lenke": "Koblingen mangler iCal-lenke",
  },
  /** Lagrede feil med tall eller navn i (se STORED_PATTERNS). */
  storedFn: {
    rejected: (status: string) => `Kanalen avviste lenken (${status}). Lag en ny eksportlenke hos kanalen og lim den inn på nytt.`,
    notFound: (status: string) => `Kanalen finner ikke kalenderen (${status}). Lenken er trolig endret eller slettet hos kanalen.`,
    trouble: (status: string) => `Kanalen har problemer akkurat nå (${status}). Vi prøver igjen ved neste synk.`,
    answered: (status: string) => `Kanalen svarte ${status}`,
    fetchFailed: (detail: string) => `Kunne ikke hente kalenderen: ${detail}`,
    emptyGuard: (n: string) => `Kalenderen fra kanalen var tom, men vi hadde ${n} kommende opphold. Avlyser ikke automatisk.`,
    hasChannel: (channel: string) => `Eiendommen har allerede en kalender fra ${channel}. Fjern den først hvis du vil bytte adresse.`,
    providerOff: (provider: string) => `${provider} er ikke slått på`,
  },
  mail: {
    intro: (title: string, property: string) => `${title} på ${property}.`,
    overlap: (from: string, to: string, nights: number) => `Overlapp: ${from} til ${to} (${nights} ${nights === 1 ? "natt" : "netter"}).`,
    stay: (n: number, label: string, from: string, to: string) => `${n}. ${label}: ${from} til ${to}`,
    details: (link: string) => `Se detaljer: ${link}`,
    open: "Åpne kanalsiden",
    conflictSubject: (title: string, property: string, from: string, to: string) => `${title}: ${property}, ${from} til ${to}`,
    unit: "Enhet",
    theProperty: "eiendommen",
    failIntro: (channel: string, property: string, n: number) => `Kalenderen fra ${channel} for ${property} har ikke latt seg hente ${n} ganger på rad.`,
    failError: (error: string | null) => `Feilen: ${error ?? "ukjent"}`,
    failAdvice: (channel: string) =>
      `Så lenge dette varer ser vi ikke nye bookinger fra ${channel}, og du kan få dobbeltbooking. Sjekk at adressen fortsatt er riktig hos kanalen, eller fjern kalenderen og lim inn en ny.`,
    lastOk: (when: string) => `Sist vellykket synk: ${when}.`,
    neverSynced: "Kalenderen har ikke vært synket ennå.",
    failSubject: (channel: string, property: string) => `Kalenderen fra ${channel} synkes ikke: ${property}`,
  },
};

export type ChannelsText = typeof nb;

const sv: ChannelsText = {
  title: "Kanaler",
  loadFailed: "Det gick inte att hämta kalenderkopplingarna. Ladda om sidan. Kontakta oss om det fortsätter.",
  channels: {
    airbnb: {
      name: "Airbnb",
      steps: [
        "Öppna annonsen i Airbnb och gå till Kalender.",
        "Välj Tillgänglighet och leta upp ”Anslut kalendrar”.",
        "Välj ”Exportera kalender” och kopiera länken.",
      ],
      importAt: "Kalender → Tillgänglighet → Anslut kalendrar → Importera kalender",
    },
    booking: {
      name: "Booking.com",
      steps: [
        "Logga in på Booking.coms extranät och öppna Kalender.",
        "Välj ”Synkronisera kalendrar”.",
        "Välj att exportera kalendern och kopiera länken.",
      ],
      importAt: "Kalender → Synkronisera kalendrar → Lägg till kalender (importera)",
    },
    vrbo: {
      name: "Vrbo",
      steps: ["Öppna kalendern för annonsen i Vrbo.", "Leta upp valet för att importera och exportera kalender.", "Kopiera exportlänken."],
      importAt: "Kalender → Importera och exportera → Importera kalender",
    },
    other: {
      name: "Annan kalender",
      steps: ["Leta upp exportlänken för kalendern (iCal eller .ics) hos tjänsten.", "Kopiera länken. Den måste börja med https://."],
      importAt: "valet för att importera en kalender (iCal)",
    },
  },
  directChannel: "Direkt",
  removedCalendar: "Borttagen kalender",
  ago: {
    never: "aldrig",
    justNow: "alldeles nyss",
    min: (n) => `för ${n} min sedan`,
    hours: (n) => `för ${n} tim sedan`,
    days: (n) => `för ${n} dagar sedan`,
  },
  copy: "Kopiera",
  copied: "Kopierat",
  copyFailed: "Markera och kopiera själv",
  networkError: "Fick ingen kontakt med servern. Kontrollera nätet och försök igen.",
  networkErrorShort: "Fick ingen kontakt med servern. Försök igen.",
  changes: (created, updated, cancelled) =>
    [created && `${created} nya`, updated && `${updated} ändrade`, cancelled && `${cancelled} borttagna`].filter(Boolean).join(", "),
  syncFailed: (failed, total, error) => `${failed} av ${total} kalendrar kunde inte hämtas${error ? `: ${error}` : "."}`,
  syncNone: "Inga kalendrar att synka.",
  syncDone: (n, changes) => `Synkade ${n} ${n === 1 ? "kalender" : "kalendrar"}. ${changes ? `Ändringar: ${changes}.` : "Inga ändringar."}`,
  removedOk: (removed) => `Kalendern är borttagen.${removed ? ` ${removed} kommande vistelser från den har tagits bort ur din kalender.` : ""}`,
  rotatedOk: "En ny adress har skapats. Kom ihåg att klistra in den hos kanalerna, den gamla fungerar inte längre.",
  syncAll: "Synka alla nu",
  connect: "Anslut kalender",
  intro:
    "Kalenderkoppling (iCal) synkar bara vilka datum som är upptagna. Pris, gästnamn och meddelanden följer inte med, och kanalerna hämtar din kalender med fördröjning (ofta en till tre timmar), så en dubbelbokning kan fortfarande ske om två gäster bokar tätt inpå varandra.",
  demoNotice:
    "Demo: kalendrar märkta ”Exempel” är inte riktiga och hämtas inte från Airbnb eller Booking.com. Du kan klistra in en riktig, offentlig iCal-adress för att prova. Allt nollställs när servern startas om.",
  staleTitle: "Kalendrarna har inte synkats på över 30 minuter",
  staleText: (ago) =>
    `Den äldsta kalendern synkades senast ${ago}. Vi har startat en synk nu. Om den här varningen står kvar när du laddar om sidan om ett par minuter körs inte den automatiska synken. Tryck på ”Synka alla nu” och hör av dig till oss.`,
  conflictsLabel: "Dubbelbokningar",
  noOverlap: (ago) => `Inga överlapp hittades mellan kalendrarna. Senast synkat ${ago}.`,
  noProperties: "Lägg till ett boende först. Sedan kan du ansluta kalendrar från Airbnb, Booking.com och Vrbo till det.",
  noCalendars: "Inga kalendrar anslutna. Bokningar från Airbnb, Booking.com och andra kanaler visas inte här förrän du ansluter deras kalender.",
  badgeExample: "Exempel (demo)",
  badgeDirect: "Direktkoppling",
  badgeError: "Fel",
  badgeOk: "OK",
  badgeNotSynced: "Inte synkad ännu",
  badgeCheck: "Kontrollera",
  lastSynced: (ago) => `Senast synkad ${ago}`,
  noUpcoming: "inga kommande vistelser",
  upcoming: (reservations, blocks) =>
    `${reservations} kommande ${reservations === 1 ? "vistelse" : "vistelser"}${blocks ? ` och ${blocks} ${blocks === 1 ? "spärr" : "spärrar"}` : ""}`,
  attempts: (n) => ` (${n} försök i rad)`,
  lastAttempt: (ago) => ` Senaste försök ${ago}.`,
  errorLasts: "Så länge felet kvarstår ser vi inga nya bokningar från den här kanalen.",
  syncNow: "Synka nu",
  remove: "Ta bort",
  exportTitle: "Din kalender ut till kanalerna",
  exportText:
    "Klistra in den här adressen hos Airbnb, Booking.com och andra kanaler. Då spärrar de datumen som är upptagna här, även direktbokningar och spärrar du lägger in själv. Utan detta går synken bara åt ett håll.",
  exportAria: (name) => `Exportadress för ${name}`,
  exportAriaShort: "Exportadress",
  newAddress: "Skapa ny adress",
  exportSecret: "Adressen är hemlig: alla som har den kan se vilka datum som är upptagna (inte namn eller pris).",
  exportLocal: " Du kör lokalt just nu, så kanalerna når inte adressen förrän appen ligger på nätet.",
  exportNoAccess: "Bara ägare och administratör kan se och kopiera adressen.",
  missingUnits: (names) => `Kan inte anslutas ännu (saknar uthyrningsenhet): ${names}.`,
  logTitle: "Synklogg",
  logEmpty: "Inga ändringar har registrerats ännu. Loggen visar synkar som gav ändringar eller fel.",
  logFirst: "Första synken, inga vistelser",
  channexTitle: "Direkt kanalkoppling (Channex)",
  channexOn: "Påslagen",
  channexEnabled: "Direktkoppling är påslagen för den här installationen.",
  channexNone: "Inga boenden är anslutna ännu. Vi sätter upp kopplingen tillsammans med dig.",
  channexCount: (n) =>
    `${n} ${n === 1 ? "boende är anslutet" : "boenden är anslutna"}. Bokningar, priser och tillgänglighet går då direkt, utan fördröjningen i iCal.`,
  channexOff:
    "Direktkoppling mot Airbnb, Booking.com och Expedia med priser, gästuppgifter och uppdatering inom några sekunder är inte tillgänglig ännu. Tills vidare används kalenderkoppling (iCal) enligt beskrivningen ovan.",
  removeTitle: (channel) => `Ta bort kalendern från ${channel}?`,
  removeText: (property, upcoming) =>
    `${property}: vi slutar hämta den här kalendern. ${
      upcoming > 0
        ? `${upcoming} kommande vistelser och spärrar som kom från den tas bort ur din kalender, så datumen blir lediga hos dig.`
        : "Den har inga kommande vistelser hos dig."
    } Vistelser som är över står kvar. Dina egna bokningar rörs inte.`,
  removeConfirm: "Ta bort kalender",
  rotateTitle: "Skapa ny exportadress?",
  rotateText: (name) =>
    `Den gamla adressen för ${name} slutar fungera direkt. Kanaler som använder den får inga uppdateringar förrän du har klistrat in den nya adressen hos dem.`,
  conflict: {
    double: "Möjlig dubbelbokning",
    echo: "Samma datum i två kalendrar",
    overlap: (from, to, nights) => `Överlapp ${from} till ${to} (${nights} ${nights === 1 ? "natt" : "nätter"}).`,
    range: (from, to) => `${from} till ${to}`,
    autoClear: "Varningen försvinner av sig själv när en av vistelserna har flyttats eller avbokats och kalendrarna har synkats.",
    viaDirect: "direktkoppling",
    viaCalendar: "kalender",
    localBlock: "Spärr som du har lagt in",
    ownerStay: "Ägarvistelse",
    directBooking: "Direktbokning",
    channelBooking: (channel) => `${channel}-bokning`,
    adviceLocalBlock:
      "Du har spärrat de här nätterna hos dig, men en kanal har ändå en bokning. Avgör om gästen kan komma, och flytta eller avboka hos kanalen om inte.",
    adviceEcho: "Datumen är exakt lika i två kalendrar. Det kan vara samma vistelse som visas två gånger, eller två olika gäster. Öppna båda kanalerna och kontrollera.",
    adviceDouble:
      "Två gäster kan ha bokat samma nätter. Öppna båda bokningarna, behåll den som gjordes först och kontakta kundtjänst hos den andra kanalen för att flytta eller avboka utan avgift.",
    adviceBookingCom:
      "Booking.com visar både bokningar och stängda datum på samma sätt i kalendern, så kontrollera i Booking.com om detta är en riktig reservation.",
  },
  modal: {
    title: "Anslut kalender",
    close: "Stäng",
    pasteUrl: "Klistra in iCal-adressen från kanalen.",
    connectedEmpty: "Kalendern är ansluten. Den har inga vistelser just nu.",
    found: (n) => `Hittade ${n} ${n === 1 ? "vistelse" : "vistelser"} i kalendern.`,
    foundDetail: (reservations, blocks) =>
      `${reservations} ${reservations === 1 ? "bokning" : "bokningar"}${blocks ? ` och ${blocks} ${blocks === 1 ? "spärr" : "spärrar"}` : ""}. De ligger nu i din kalender och uppdateras automatiskt.`,
    conflicts: (n) =>
      `${n === 1 ? "En vistelse överlappar" : `${n} vistelser överlappar`} med något som redan ligger i din kalender. Se varningen högst upp på sidan.`,
    nextStep: (channel) => `Nästa steg: ge ${channel} din kalender`,
    nextStepText: (channel, importAt) =>
      `För att ${channel} ska spärra datum som är upptagna hos dig klistrar du in den här adressen hos dem under ${importAt}. Menyerna kan heta något lite annat.`,
    done: "Klar",
    property: "Boende",
    channel: "Kanal",
    howTo: (channel) => `Så hittar du adressen${channel ? ` hos ${channel}` : ""}`,
    menusChange: (channel) => `Menyerna hos ${channel} ändras ibland. Leta efter ”exportera kalender” eller ”iCal”.`,
    urlLabel: "iCal-adress från kanalen",
    cancel: "Avbryt",
    fetching: "Hämtar kalendern …",
    submit: "Anslut och hämta",
  },
  errors: {
    generic: "Något gick fel. Försök igen.",
    no_access: "Bara ägare och administratör kan ändra kalenderkopplingar.",
    not_signed_in: "Du måste vara inloggad.",
    pick_channel: "Välj en kanal.",
    property_not_found: "Hittade inte boendet.",
    property_no_unit: "Boendet saknar uthyrningsenhet. Öppna boendet och spara det först.",
    calendar_not_found: "Hittade inte kalendern.",
  },
  stored: {
    "Ukjent kanal": "Okänd kanal",
    "Lim inn iCal-adressen fra kanalen.": "Klistra in iCal-adressen från kanalen.",
    "Adressen er for lang.": "Adressen är för lång.",
    "Ugyldig lenke": "Ogiltig länk",
    "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.":
      "Det här är din egen exportadress. Den ska klistras in hos kanalen. Här klistrar du in adressen du får från kanalen.",
    "Denne kalenderen er allerede koblet til eiendommen.": "Den här kalendern är redan ansluten till boendet.",
    "Kunne ikke lese kalenderen.": "Det gick inte att läsa kalendern.",
    "Fant ikke kalenderen.": "Hittade inte kalendern.",
    "Lenken må bruke https": "Länken måste använda https",
    "Lenken må bruke https (begynne med https://)": "Länken måste använda https (börja med https://)",
    "Lenken peker til en intern adresse": "Länken pekar på en intern adress",
    "Lenken kan ikke ha brukernavn/passord": "Länken får inte innehålla användarnamn eller lösenord",
    "Lenken kan ikke bruke en egen port": "Länken får inte använda en egen port",
    "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.": "Hittade inte webbplatsen i länken. Kontrollera att adressen stämmer.",
    "Omdirigering uten mål": "Omdirigering utan mål",
    "Ingen respons": "Inget svar",
    "For mange omdirigeringer": "För många omdirigeringar",
    "Kalenderen er for stor": "Kalendern är för stor",
    "Kanalen svarte ikke innen 15 sekunder": "Kanalen svarade inte inom 15 sekunder",
    "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.": "Kanalen ber oss vänta lite (429). Vi försöker igen vid nästa synk.",
    "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?": "BEGIN:VCALENDAR saknas – är det här en iCal-länk?",
    "Koblingen mangler iCal-lenke": "Kopplingen saknar iCal-länk",
  },
  storedFn: {
    rejected: (status) => `Kanalen avvisade länken (${status}). Skapa en ny exportlänk hos kanalen och klistra in den igen.`,
    notFound: (status) => `Kanalen hittar inte kalendern (${status}). Länken har troligen ändrats eller tagits bort hos kanalen.`,
    trouble: (status) => `Kanalen har problem just nu (${status}). Vi försöker igen vid nästa synk.`,
    answered: (status) => `Kanalen svarade ${status}`,
    fetchFailed: (detail) => `Det gick inte att hämta kalendern: ${detail}`,
    emptyGuard: (n) => `Kalendern från kanalen var tom, men vi hade ${n} kommande vistelser. Avbokar inte automatiskt.`,
    hasChannel: (channel) => `Boendet har redan en kalender från ${channel}. Ta bort den först om du vill byta adress.`,
    providerOff: (provider) => `${provider} är inte påslaget`,
  },
  mail: {
    intro: (title, property) => `${title} på ${property}.`,
    overlap: (from, to, nights) => `Överlapp: ${from} till ${to} (${nights} ${nights === 1 ? "natt" : "nätter"}).`,
    stay: (n, label, from, to) => `${n}. ${label}: ${from} till ${to}`,
    details: (link) => `Se detaljer: ${link}`,
    open: "Öppna kanalsidan",
    conflictSubject: (title, property, from, to) => `${title}: ${property}, ${from} till ${to}`,
    unit: "Enhet",
    theProperty: "boendet",
    failIntro: (channel, property, n) => `Kalendern från ${channel} för ${property} har inte gått att hämta ${n} gånger i rad.`,
    failError: (error) => `Felet: ${error ?? "okänt"}`,
    failAdvice: (channel) =>
      `Så länge detta pågår ser vi inga nya bokningar från ${channel}, och du kan få en dubbelbokning. Kontrollera att adressen fortfarande stämmer hos kanalen, eller ta bort kalendern och klistra in en ny.`,
    lastOk: (when) => `Senaste lyckade synk: ${when}.`,
    neverSynced: "Kalendern har inte synkats ännu.",
    failSubject: (channel, property) => `Kalendern från ${channel} synkas inte: ${property}`,
  },
};

const da: ChannelsText = {
  title: "Kanaler",
  loadFailed: "Kunne ikke hente kalenderkoblingerne. Genindlæs siden. Kontakt os, hvis det fortsætter.",
  channels: {
    airbnb: {
      name: "Airbnb",
      steps: [
        "Åbn annoncen i Airbnb, og gå til Kalender.",
        "Vælg Tilgængelighed, og find »Tilslut kalendere«.",
        "Vælg »Eksportér kalender«, og kopiér linket.",
      ],
      importAt: "Kalender → Tilgængelighed → Tilslut kalendere → Importér kalender",
    },
    booking: {
      name: "Booking.com",
      steps: [
        "Log ind på Booking.coms ekstranet, og åbn Kalender.",
        "Vælg »Synkroniser kalendere«.",
        "Vælg at eksportere kalenderen, og kopiér linket.",
      ],
      importAt: "Kalender → Synkroniser kalendere → Tilføj kalender (importér)",
    },
    vrbo: {
      name: "Vrbo",
      steps: ["Åbn kalenderen for annoncen i Vrbo.", "Find muligheden for at importere og eksportere kalender.", "Kopiér eksportlinket."],
      importAt: "Kalender → Importér og eksportér → Importér kalender",
    },
    other: {
      name: "Anden kalender",
      steps: ["Find eksportlinket til kalenderen (iCal eller .ics) hos tjenesten.", "Kopiér linket. Det skal begynde med https://."],
      importAt: "muligheden for at importere en kalender (iCal)",
    },
  },
  directChannel: "Direkte",
  removedCalendar: "Fjernet kalender",
  ago: {
    never: "aldrig",
    justNow: "lige nu",
    min: (n) => `for ${n} min. siden`,
    hours: (n) => `for ${n} t. siden`,
    days: (n) => `for ${n} dage siden`,
  },
  copy: "Kopiér",
  copied: "Kopieret",
  copyFailed: "Markér og kopiér selv",
  networkError: "Kunne ikke få kontakt med serveren. Tjek forbindelsen, og prøv igen.",
  networkErrorShort: "Kunne ikke få kontakt med serveren. Prøv igen.",
  changes: (created, updated, cancelled) =>
    [created && `${created} nye`, updated && `${updated} ændret`, cancelled && `${cancelled} fjernet`].filter(Boolean).join(", "),
  syncFailed: (failed, total, error) => `${failed} af ${total} kalendere kunne ikke hentes${error ? `: ${error}` : "."}`,
  syncNone: "Ingen kalendere at synkronisere.",
  syncDone: (n, changes) => `Synkroniserede ${n} ${n === 1 ? "kalender" : "kalendere"}. ${changes ? `Ændringer: ${changes}.` : "Ingen ændringer."}`,
  removedOk: (removed) => `Kalenderen er fjernet.${removed ? ` ${removed} kommende ophold fra den er taget ud af din kalender.` : ""}`,
  rotatedOk: "Der er lavet en ny adresse. Husk at indsætte den hos kanalerne, den gamle virker ikke længere.",
  syncAll: "Synkroniser alle nu",
  connect: "Tilslut kalender",
  intro:
    "Kalenderkobling (iCal) synkroniserer kun, hvilke datoer der er optaget. Pris, gæstenavn og beskeder følger ikke med, og kanalerne henter din kalender med forsinkelse (ofte en til tre timer), så en dobbeltbooking kan stadig ske, hvis to gæster bestiller tæt på hinanden.",
  demoNotice:
    "Demo: kalendere mærket »Eksempel« er ikke ægte og hentes ikke fra Airbnb eller Booking.com. Du kan indsætte en ægte, offentlig iCal-adresse for at prøve. Alt nulstilles, når serveren genstartes.",
  staleTitle: "Kalenderne er ikke synkroniseret i over 30 minutter",
  staleText: (ago) =>
    `Den ældste kalender blev sidst synkroniseret ${ago}. Vi har startet en synkronisering nu. Hvis denne advarsel stadig står her, når du genindlæser siden om et par minutter, kører den automatiske synkronisering ikke. Tryk på »Synkroniser alle nu«, og giv os besked.`,
  conflictsLabel: "Dobbeltbookinger",
  noOverlap: (ago) => `Ingen overlap fundet mellem kalenderne. Sidst synkroniseret ${ago}.`,
  noProperties: "Tilføj en ejendom først. Derefter kan du tilslutte kalendere fra Airbnb, Booking.com og Vrbo til den.",
  noCalendars: "Ingen kalendere tilsluttet. Bookinger fra Airbnb, Booking.com og andre kanaler vises ikke her, før du tilslutter deres kalender.",
  badgeExample: "Eksempel (demo)",
  badgeDirect: "Direkte kobling",
  badgeError: "Fejl",
  badgeOk: "OK",
  badgeNotSynced: "Ikke synkroniseret endnu",
  badgeCheck: "Tjek",
  lastSynced: (ago) => `Sidst synkroniseret ${ago}`,
  noUpcoming: "ingen kommende ophold",
  upcoming: (reservations, blocks) =>
    `${reservations} kommende ophold${blocks ? ` og ${blocks} ${blocks === 1 ? "spærring" : "spærringer"}` : ""}`,
  attempts: (n) => ` (${n} forsøg i træk)`,
  lastAttempt: (ago) => ` Sidst forsøgt ${ago}.`,
  errorLasts: "Så længe fejlen varer, ser vi ikke nye bookinger fra denne kanal.",
  syncNow: "Synkroniser nu",
  remove: "Fjern",
  exportTitle: "Din kalender ud til kanalerne",
  exportText:
    "Indsæt denne adresse hos Airbnb, Booking.com og andre kanaler. Så spærrer de datoerne, der er optaget her, også direkte bookinger og spærringer, du selv lægger ind. Uden dette går synkroniseringen kun den ene vej.",
  exportAria: (name) => `Eksportadresse for ${name}`,
  exportAriaShort: "Eksportadresse",
  newAddress: "Lav ny adresse",
  exportSecret: "Adressen er hemmelig: alle, der har den, kan se, hvilke datoer der er optaget (ikke navn eller pris).",
  exportLocal: " Du kører lokalt lige nu, så kanalerne kan ikke nå adressen, før appen ligger på nettet.",
  exportNoAccess: "Kun ejer og administrator kan se og kopiere adressen.",
  missingUnits: (names) => `Kan ikke tilsluttes endnu (mangler udlejningsenhed): ${names}.`,
  logTitle: "Synkroniseringslog",
  logEmpty: "Der er ikke registreret ændringer endnu. Loggen viser synkroniseringer, der gav ændringer eller fejl.",
  logFirst: "Første synkronisering, ingen ophold",
  channexTitle: "Direkte kanalkobling (Channex)",
  channexOn: "Slået til",
  channexEnabled: "Direkte kobling er slået til for denne installation.",
  channexNone: "Ingen ejendomme er tilsluttet endnu. Vi sætter koblingen op sammen med dig.",
  channexCount: (n) =>
    `${n} ${n === 1 ? "ejendom er" : "ejendomme er"} tilsluttet. Bookinger, priser og tilgængelighed går så direkte, uden forsinkelsen i iCal.`,
  channexOff:
    "Direkte kobling til Airbnb, Booking.com og Expedia med priser, gæstedata og opdatering inden for få sekunder er ikke tilgængelig endnu. Indtil videre bruges kalenderkobling (iCal) som beskrevet ovenfor.",
  removeTitle: (channel) => `Fjern kalenderen fra ${channel}?`,
  removeText: (property, upcoming) =>
    `${property}: vi holder op med at hente denne kalender. ${
      upcoming > 0
        ? `${upcoming} kommende ophold og spærringer, der kom fra den, tages ud af din kalender, så datoerne bliver ledige hos dig.`
        : "Den har ingen kommende ophold hos dig."
    } Ophold, der er slut, bliver stående. Dine egne bookinger røres ikke.`,
  removeConfirm: "Fjern kalender",
  rotateTitle: "Lav ny eksportadresse?",
  rotateText: (name) =>
    `Den gamle adresse for ${name} holder op med at virke med det samme. Kanaler, der bruger den, får ikke længere opdateringer, før du har indsat den nye adresse hos dem.`,
  conflict: {
    double: "Mulig dobbeltbooking",
    echo: "Samme datoer i to kalendere",
    overlap: (from, to, nights) => `Overlap ${from} til ${to} (${nights} ${nights === 1 ? "nat" : "nætter"}).`,
    range: (from, to) => `${from} til ${to}`,
    autoClear: "Advarslen forsvinder af sig selv, når et af opholdene er flyttet eller afbestilt, og kalenderne er synkroniseret.",
    viaDirect: "direkte kobling",
    viaCalendar: "kalender",
    localBlock: "Spærring lagt ind hos dig",
    ownerStay: "Ejerophold",
    directBooking: "Direkte booking",
    channelBooking: (channel) => `${channel}-booking`,
    adviceLocalBlock:
      "Du har spærret disse nætter hos dig, men en kanal har alligevel en booking. Afgør, om gæsten kan komme, og flyt eller afbestil hos kanalen, hvis ikke.",
    adviceEcho: "Datoerne er helt ens i to kalendere. Det kan være det samme ophold vist to gange eller to forskellige gæster. Åbn begge kanaler, og tjek.",
    adviceDouble:
      "To gæster kan have booket de samme nætter. Åbn begge bookinger, behold den, der blev bestilt først, og kontakt kundeservice hos den anden kanal for at flytte eller afbestille uden gebyr.",
    adviceBookingCom:
      "Booking.com viser både bookinger og lukkede datoer ens i kalenderen, så tjek i Booking.com, om det er en ægte reservation.",
  },
  modal: {
    title: "Tilslut kalender",
    close: "Luk",
    pasteUrl: "Indsæt iCal-adressen fra kanalen.",
    connectedEmpty: "Kalenderen er tilsluttet. Den har ingen ophold lige nu.",
    found: (n) => `Fandt ${n} ophold i kalenderen.`,
    foundDetail: (reservations, blocks) =>
      `${reservations} ${reservations === 1 ? "booking" : "bookinger"}${blocks ? ` og ${blocks} ${blocks === 1 ? "spærring" : "spærringer"}` : ""}. De ligger nu i din kalender og opdateres automatisk.`,
    conflicts: (n) =>
      `${n === 1 ? "Ét ophold overlapper" : `${n} ophold overlapper`} med noget, der allerede ligger i din kalender. Se advarslen øverst på siden.`,
    nextStep: (channel) => `Næste trin: giv ${channel} din kalender`,
    nextStepText: (channel, importAt) =>
      `For at ${channel} skal spærre datoer, der er optaget hos dig, indsætter du denne adresse hos dem under ${importAt}. Menuerne kan hedde noget lidt andet.`,
    done: "Færdig",
    property: "Ejendom",
    channel: "Kanal",
    howTo: (channel) => `Sådan finder du adressen${channel ? ` hos ${channel}` : ""}`,
    menusChange: (channel) => `Menuerne hos ${channel} ændrer sig af og til. Kig efter »eksportér kalender« eller »iCal«.`,
    urlLabel: "iCal-adresse fra kanalen",
    cancel: "Annuller",
    fetching: "Henter kalenderen …",
    submit: "Tilslut og hent",
  },
  errors: {
    generic: "Noget gik galt. Prøv igen.",
    no_access: "Kun ejer og administrator kan ændre kalenderkoblinger.",
    not_signed_in: "Du skal være logget ind.",
    pick_channel: "Vælg en kanal.",
    property_not_found: "Kunne ikke finde ejendommen.",
    property_no_unit: "Ejendommen mangler en udlejningsenhed. Åbn ejendommen, og gem den først.",
    calendar_not_found: "Kunne ikke finde kalenderen.",
  },
  stored: {
    "Ukjent kanal": "Ukendt kanal",
    "Lim inn iCal-adressen fra kanalen.": "Indsæt iCal-adressen fra kanalen.",
    "Adressen er for lang.": "Adressen er for lang.",
    "Ugyldig lenke": "Ugyldigt link",
    "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.":
      "Dette er din egen eksportadresse. Den skal indsættes hos kanalen. Her indsætter du den adresse, du får fra kanalen.",
    "Denne kalenderen er allerede koblet til eiendommen.": "Denne kalender er allerede tilsluttet ejendommen.",
    "Kunne ikke lese kalenderen.": "Kunne ikke læse kalenderen.",
    "Fant ikke kalenderen.": "Kunne ikke finde kalenderen.",
    "Lenken må bruke https": "Linket skal bruge https",
    "Lenken må bruke https (begynne med https://)": "Linket skal bruge https (begynde med https://)",
    "Lenken peker til en intern adresse": "Linket peger på en intern adresse",
    "Lenken kan ikke ha brukernavn/passord": "Linket må ikke indeholde brugernavn eller adgangskode",
    "Lenken kan ikke bruke en egen port": "Linket må ikke bruge en særlig port",
    "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.": "Kunne ikke finde webstedet i linket. Tjek, at adressen er rigtig.",
    "Omdirigering uten mål": "Omdirigering uden mål",
    "Ingen respons": "Intet svar",
    "For mange omdirigeringer": "For mange omdirigeringer",
    "Kalenderen er for stor": "Kalenderen er for stor",
    "Kanalen svarte ikke innen 15 sekunder": "Kanalen svarede ikke inden for 15 sekunder",
    "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.": "Kanalen beder os vente lidt (429). Vi prøver igen ved næste synkronisering.",
    "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?": "BEGIN:VCALENDAR mangler – er dette et iCal-link?",
    "Koblingen mangler iCal-lenke": "Koblingen mangler et iCal-link",
  },
  storedFn: {
    rejected: (status) => `Kanalen afviste linket (${status}). Lav et nyt eksportlink hos kanalen, og indsæt det igen.`,
    notFound: (status) => `Kanalen kan ikke finde kalenderen (${status}). Linket er sandsynligvis ændret eller slettet hos kanalen.`,
    trouble: (status) => `Kanalen har problemer lige nu (${status}). Vi prøver igen ved næste synkronisering.`,
    answered: (status) => `Kanalen svarede ${status}`,
    fetchFailed: (detail) => `Kunne ikke hente kalenderen: ${detail}`,
    emptyGuard: (n) => `Kalenderen fra kanalen var tom, men vi havde ${n} kommende ophold. Afbestiller ikke automatisk.`,
    hasChannel: (channel) => `Ejendommen har allerede en kalender fra ${channel}. Fjern den først, hvis du vil skifte adresse.`,
    providerOff: (provider) => `${provider} er ikke slået til`,
  },
  mail: {
    intro: (title, property) => `${title} på ${property}.`,
    overlap: (from, to, nights) => `Overlap: ${from} til ${to} (${nights} ${nights === 1 ? "nat" : "nætter"}).`,
    stay: (n, label, from, to) => `${n}. ${label}: ${from} til ${to}`,
    details: (link) => `Se detaljer: ${link}`,
    open: "Åbn kanalsiden",
    conflictSubject: (title, property, from, to) => `${title}: ${property}, ${from} til ${to}`,
    unit: "Enhed",
    theProperty: "ejendommen",
    failIntro: (channel, property, n) => `Kalenderen fra ${channel} for ${property} har ikke kunnet hentes ${n} gange i træk.`,
    failError: (error) => `Fejlen: ${error ?? "ukendt"}`,
    failAdvice: (channel) =>
      `Så længe det varer, ser vi ikke nye bookinger fra ${channel}, og du kan få en dobbeltbooking. Tjek, at adressen stadig er rigtig hos kanalen, eller fjern kalenderen og indsæt en ny.`,
    lastOk: (when) => `Seneste vellykkede synkronisering: ${when}.`,
    neverSynced: "Kalenderen har ikke været synkroniseret endnu.",
    failSubject: (channel, property) => `Kalenderen fra ${channel} synkroniseres ikke: ${property}`,
  },
};

const fi: ChannelsText = {
  title: "Kanavat",
  loadFailed: "Kalenteriyhteyksien haku epäonnistui. Lataa sivu uudelleen. Ota meihin yhteyttä, jos ongelma jatkuu.",
  channels: {
    airbnb: {
      name: "Airbnb",
      steps: [
        "Avaa ilmoitus Airbnb:ssä ja siirry Kalenteriin.",
        "Valitse Saatavuus ja etsi kohta ”Yhdistä kalenterit”.",
        "Valitse ”Vie kalenteri” ja kopioi linkki.",
      ],
      importAt: "Kalenteri → Saatavuus → Yhdistä kalenterit → Tuo kalenteri",
    },
    booking: {
      name: "Booking.com",
      steps: [
        "Kirjaudu Booking.comin extranetiin ja avaa Kalenteri.",
        "Valitse ”Synkronoi kalenterit”.",
        "Valitse kalenterin vienti ja kopioi linkki.",
      ],
      importAt: "Kalenteri → Synkronoi kalenterit → Lisää kalenteri (tuonti)",
    },
    vrbo: {
      name: "Vrbo",
      steps: ["Avaa ilmoituksen kalenteri Vrbossa.", "Etsi kalenterin tuonti- ja vientivalinta.", "Kopioi vientilinkki."],
      importAt: "Kalenteri → Tuonti ja vienti → Tuo kalenteri",
    },
    other: {
      name: "Muu kalenteri",
      steps: ["Etsi palvelusta kalenterin vientilinkki (iCal tai .ics).", "Kopioi linkki. Sen pitää alkaa https://."],
      importAt: "kalenterin tuontivalinta (iCal)",
    },
  },
  directChannel: "Suora",
  removedCalendar: "Poistettu kalenteri",
  ago: {
    never: "ei koskaan",
    justNow: "juuri äsken",
    min: (n) => `${n} min sitten`,
    hours: (n) => `${n} t sitten`,
    days: (n) => `${n} päivää sitten`,
  },
  copy: "Kopioi",
  copied: "Kopioitu",
  copyFailed: "Valitse ja kopioi itse",
  networkError: "Palvelimeen ei saatu yhteyttä. Tarkista verkkoyhteys ja yritä uudelleen.",
  networkErrorShort: "Palvelimeen ei saatu yhteyttä. Yritä uudelleen.",
  changes: (created, updated, cancelled) =>
    [created && `${created} uutta`, updated && `${updated} muutettu`, cancelled && `${cancelled} poistettu`].filter(Boolean).join(", "),
  syncFailed: (failed, total, error) => `${failed}/${total} kalenterin haku epäonnistui${error ? `: ${error}` : "."}`,
  syncNone: "Ei synkronoitavia kalentereita.",
  syncDone: (n, changes) => `Synkronoitu ${n} ${n === 1 ? "kalenteri" : "kalenteria"}. ${changes ? `Muutokset: ${changes}.` : "Ei muutoksia."}`,
  removedOk: (removed) => `Kalenteri on poistettu.${removed ? ` ${removed} siitä tullutta tulevaa varausta on poistettu kalenteristasi.` : ""}`,
  rotatedOk: "Uusi osoite on luotu. Muista liittää se kanaviin, sillä vanha ei enää toimi.",
  syncAll: "Synkronoi kaikki nyt",
  connect: "Yhdistä kalenteri",
  intro:
    "Kalenteriyhteys (iCal) synkronoi vain sen, mitkä päivät ovat varattuja. Hinta, vieraan nimi ja viestit eivät siirry, ja kanavat hakevat kalenterisi viiveellä (usein yhdestä kolmeen tuntia), joten kaksoisvaraus on yhä mahdollinen, jos kaksi vierasta varaa lähes samaan aikaan.",
  demoNotice:
    "Demo: ”Esimerkki”-merkityt kalenterit eivät ole aitoja, eikä niitä haeta Airbnb:stä tai Booking.comista. Voit kokeilla liittämällä aidon, julkisen iCal-osoitteen. Kaikki nollautuu, kun palvelin käynnistetään uudelleen.",
  staleTitle: "Kalentereita ei ole synkronoitu yli 30 minuuttiin",
  staleText: (ago) =>
    `Vanhin kalenteri synkronoitiin viimeksi ${ago}. Käynnistimme synkronoinnin nyt. Jos tämä varoitus näkyy yhä, kun lataat sivun uudelleen parin minuutin päästä, automaattinen synkronointi ei ole käynnissä. Paina ”Synkronoi kaikki nyt” ja ilmoita meille.`,
  conflictsLabel: "Kaksoisvaraukset",
  noOverlap: (ago) => `Kalentereissa ei ole päällekkäisyyksiä. Viimeksi synkronoitu ${ago}.`,
  noProperties: "Lisää ensin kohde. Sen jälkeen voit yhdistää siihen kalenterit Airbnb:stä, Booking.comista ja Vrbosta.",
  noCalendars: "Kalentereita ei ole yhdistetty. Airbnb:n, Booking.comin ja muiden kanavien varaukset näkyvät täällä vasta, kun yhdistät niiden kalenterin.",
  badgeExample: "Esimerkki (demo)",
  badgeDirect: "Suora yhteys",
  badgeError: "Virhe",
  badgeOk: "OK",
  badgeNotSynced: "Ei vielä synkronoitu",
  badgeCheck: "Tarkista",
  lastSynced: (ago) => `Viimeksi synkronoitu ${ago}`,
  noUpcoming: "ei tulevia varauksia",
  upcoming: (reservations, blocks) =>
    `${reservations} ${reservations === 1 ? "tuleva varaus" : "tulevaa varausta"}${blocks ? ` ja ${blocks} ${blocks === 1 ? "esto" : "estoa"}` : ""}`,
  attempts: (n) => ` (${n} yritystä peräkkäin)`,
  lastAttempt: (ago) => ` Viimeksi yritetty ${ago}.`,
  errorLasts: "Niin kauan kuin virhe jatkuu, emme näe tämän kanavan uusia varauksia.",
  syncNow: "Synkronoi nyt",
  remove: "Poista",
  exportTitle: "Kalenterisi kanaville",
  exportText:
    "Liitä tämä osoite Airbnb:hen, Booking.comiin ja muihin kanaviin. Silloin ne sulkevat täällä varatut päivät, myös suorat varaukset ja itse lisäämäsi estot. Ilman tätä synkronointi kulkee vain yhteen suuntaan.",
  exportAria: (name) => `Vientiosoite kohteelle ${name}`,
  exportAriaShort: "Vientiosoite",
  newAddress: "Luo uusi osoite",
  exportSecret: "Osoite on salainen: kuka tahansa, jolla se on, näkee varatut päivät (ei nimiä eikä hintoja).",
  exportLocal: " Käytät sovellusta nyt paikallisesti, joten kanavat eivät tavoita osoitetta ennen kuin sovellus on verkossa.",
  exportNoAccess: "Vain omistaja ja ylläpitäjä voivat nähdä ja kopioida osoitteen.",
  missingUnits: (names) => `Ei voi vielä yhdistää (vuokrausyksikkö puuttuu): ${names}.`,
  logTitle: "Synkronointiloki",
  logEmpty: "Muutoksia ei ole vielä kirjattu. Lokissa näkyvät synkronoinnit, joissa oli muutoksia tai virheitä.",
  logFirst: "Ensimmäinen synkronointi, ei varauksia",
  channexTitle: "Suora kanavayhteys (Channex)",
  channexOn: "Käytössä",
  channexEnabled: "Suora yhteys on käytössä tässä asennuksessa.",
  channexNone: "Yhtään kohdetta ei ole vielä yhdistetty. Teemme yhdistämisen yhdessä kanssasi.",
  channexCount: (n) =>
    `${n} ${n === 1 ? "kohde on yhdistetty" : "kohdetta on yhdistetty"}. Varaukset, hinnat ja saatavuus kulkevat silloin suoraan ilman iCalin viivettä.`,
  channexOff:
    "Suora yhteys Airbnb:hen, Booking.comiin ja Expediaan hintoineen, vierastietoineen ja sekunneissa päivittyvine tietoineen ei ole vielä saatavilla. Toistaiseksi käytetään yllä kuvattua kalenteriyhteyttä (iCal).",
  removeTitle: (channel) => `Poistetaanko kalenteri kanavasta ${channel}?`,
  removeText: (property, upcoming) =>
    `${property}: lopetamme tämän kalenterin hakemisen. ${
      upcoming > 0
        ? `${upcoming} siitä tullutta tulevaa varausta ja estoa poistetaan kalenteristasi, joten päivät vapautuvat sinulla.`
        : "Siitä ei ole tulevia varauksia kalenterissasi."
    } Päättyneet varaukset säilyvät. Omiin varauksiisi ei kosketa.`,
  removeConfirm: "Poista kalenteri",
  rotateTitle: "Luodaanko uusi vientiosoite?",
  rotateText: (name) =>
    `Kohteen ${name} vanha osoite lakkaa toimimasta heti. Sitä käyttävät kanavat eivät saa päivityksiä ennen kuin olet liittänyt uuden osoitteen niihin.`,
  conflict: {
    double: "Mahdollinen kaksoisvaraus",
    echo: "Samat päivät kahdessa kalenterissa",
    overlap: (from, to, nights) => `Päällekkäisyys ${from} – ${to} (${nights} ${nights === 1 ? "yö" : "yötä"}).`,
    range: (from, to) => `${from} – ${to}`,
    autoClear: "Varoitus poistuu itsestään, kun toinen varauksista on siirretty tai peruttu ja kalenterit on synkronoitu.",
    viaDirect: "suora yhteys",
    viaCalendar: "kalenteri",
    localBlock: "Itse lisäämäsi esto",
    ownerStay: "Omistajan käyttö",
    directBooking: "Suora varaus",
    channelBooking: (channel) => `${channel}-varaus`,
    adviceLocalBlock:
      "Olet sulkenut nämä yöt, mutta kanavalla on silti varaus. Päätä, voiko vieras tulla, ja siirrä tai peru varaus kanavalla, jos ei voi.",
    adviceEcho: "Päivät ovat täsmälleen samat kahdessa kalenterissa. Kyse voi olla samasta varauksesta kahteen kertaan tai kahdesta eri vieraasta. Avaa molemmat kanavat ja tarkista.",
    adviceDouble:
      "Kaksi vierasta on voinut varata samat yöt. Avaa molemmat varaukset, pidä ensin tehty ja ota yhteyttä toisen kanavan asiakaspalveluun, jotta varaus siirretään tai perutaan ilman kuluja.",
    adviceBookingCom:
      "Booking.com näyttää varaukset ja suljetut päivät kalenterissa samalla tavalla, joten tarkista Booking.comista, onko kyseessä oikea varaus.",
  },
  modal: {
    title: "Yhdistä kalenteri",
    close: "Sulje",
    pasteUrl: "Liitä kanavalta saatu iCal-osoite.",
    connectedEmpty: "Kalenteri on yhdistetty. Siinä ei ole varauksia juuri nyt.",
    found: (n) => `Kalenterista löytyi ${n} ${n === 1 ? "varaus" : "varausta"}.`,
    foundDetail: (reservations, blocks) =>
      `${reservations} ${reservations === 1 ? "varaus" : "varausta"}${blocks ? ` ja ${blocks} ${blocks === 1 ? "esto" : "estoa"}` : ""}. Ne ovat nyt kalenterissasi ja päivittyvät automaattisesti.`,
    conflicts: (n) =>
      `${n === 1 ? "Yksi varaus on" : `${n} varausta on`} päällekkäin jonkin kalenterissasi jo olevan kanssa. Katso varoitus sivun yläosasta.`,
    nextStep: (channel) => `Seuraavaksi: anna kalenterisi kanavalle ${channel}`,
    nextStepText: (channel, importAt) =>
      `Jotta ${channel} sulkee sinulla varatut päivät, liitä tämä osoite sinne kohdassa ${importAt}. Valikoiden nimet voivat poiketa hieman.`,
    done: "Valmis",
    property: "Kohde",
    channel: "Kanava",
    howTo: (channel) => `Näin löydät osoitteen${channel ? ` (${channel})` : ""}`,
    menusChange: (channel) => `Kanavan ${channel} valikot muuttuvat toisinaan. Etsi kohtaa ”vie kalenteri” tai ”iCal”.`,
    urlLabel: "Kanavan iCal-osoite",
    cancel: "Peruuta",
    fetching: "Haetaan kalenteria …",
    submit: "Yhdistä ja hae",
  },
  errors: {
    generic: "Jokin meni vikaan. Yritä uudelleen.",
    no_access: "Vain omistaja ja ylläpitäjä voivat muuttaa kalenteriyhteyksiä.",
    not_signed_in: "Sinun on oltava kirjautuneena.",
    pick_channel: "Valitse kanava.",
    property_not_found: "Kohdetta ei löytynyt.",
    property_no_unit: "Kohteelta puuttuu vuokrausyksikkö. Avaa kohde ja tallenna se ensin.",
    calendar_not_found: "Kalenteria ei löytynyt.",
  },
  stored: {
    "Ukjent kanal": "Tuntematon kanava",
    "Lim inn iCal-adressen fra kanalen.": "Liitä kanavalta saatu iCal-osoite.",
    "Adressen er for lang.": "Osoite on liian pitkä.",
    "Ugyldig lenke": "Virheellinen linkki",
    "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.":
      "Tämä on oma vientiosoitteesi. Se liitetään kanavaan. Tähän liitetään kanavalta saatu osoite.",
    "Denne kalenderen er allerede koblet til eiendommen.": "Tämä kalenteri on jo yhdistetty kohteeseen.",
    "Kunne ikke lese kalenderen.": "Kalenterin lukeminen epäonnistui.",
    "Fant ikke kalenderen.": "Kalenteria ei löytynyt.",
    "Lenken må bruke https": "Linkin on käytettävä https-yhteyttä",
    "Lenken må bruke https (begynne med https://)": "Linkin on käytettävä https-yhteyttä (alettava https://)",
    "Lenken peker til en intern adresse": "Linkki osoittaa sisäiseen osoitteeseen",
    "Lenken kan ikke ha brukernavn/passord": "Linkissä ei saa olla käyttäjätunnusta tai salasanaa",
    "Lenken kan ikke bruke en egen port": "Linkissä ei saa käyttää omaa porttia",
    "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.": "Linkin sivustoa ei löytynyt. Tarkista, että osoite on oikein.",
    "Omdirigering uten mål": "Uudelleenohjaus ilman kohdetta",
    "Ingen respons": "Ei vastausta",
    "For mange omdirigeringer": "Liian monta uudelleenohjausta",
    "Kalenderen er for stor": "Kalenteri on liian suuri",
    "Kanalen svarte ikke innen 15 sekunder": "Kanava ei vastannut 15 sekunnissa",
    "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.": "Kanava pyytää odottamaan hetken (429). Yritämme uudelleen seuraavassa synkronoinnissa.",
    "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?": "BEGIN:VCALENDAR puuttuu – onko tämä iCal-linkki?",
    "Koblingen mangler iCal-lenke": "Yhteydeltä puuttuu iCal-linkki",
  },
  storedFn: {
    rejected: (status) => `Kanava hylkäsi linkin (${status}). Luo kanavalla uusi vientilinkki ja liitä se uudelleen.`,
    notFound: (status) => `Kanava ei löydä kalenteria (${status}). Linkki on luultavasti muutettu tai poistettu kanavalla.`,
    trouble: (status) => `Kanavalla on juuri nyt ongelmia (${status}). Yritämme uudelleen seuraavassa synkronoinnissa.`,
    answered: (status) => `Kanava vastasi ${status}`,
    fetchFailed: (detail) => `Kalenterin haku epäonnistui: ${detail}`,
    emptyGuard: (n) => `Kanavan kalenteri oli tyhjä, mutta meillä oli ${n} tulevaa varausta. Emme peru niitä automaattisesti.`,
    hasChannel: (channel) => `Kohteella on jo kalenteri kanavasta ${channel}. Poista se ensin, jos haluat vaihtaa osoitteen.`,
    providerOff: (provider) => `${provider} ei ole käytössä`,
  },
  mail: {
    intro: (title, property) => `${title}: ${property}.`,
    overlap: (from, to, nights) => `Päällekkäisyys: ${from} – ${to} (${nights} ${nights === 1 ? "yö" : "yötä"}).`,
    stay: (n, label, from, to) => `${n}. ${label}: ${from} – ${to}`,
    details: (link) => `Katso tiedot: ${link}`,
    open: "Avaa kanavasivu",
    conflictSubject: (title, property, from, to) => `${title}: ${property}, ${from} – ${to}`,
    unit: "Yksikkö",
    theProperty: "kohde",
    failIntro: (channel, property, n) => `Kanavan ${channel} kalenterin haku kohteelle ${property} on epäonnistunut ${n} kertaa peräkkäin.`,
    failError: (error) => `Virhe: ${error ?? "tuntematon"}`,
    failAdvice: (channel) =>
      `Niin kauan kuin tämä jatkuu, emme näe kanavan ${channel} uusia varauksia, ja voit saada kaksoisvarauksen. Tarkista, että osoite on yhä oikea kanavalla, tai poista kalenteri ja liitä uusi.`,
    lastOk: (when) => `Viimeisin onnistunut synkronointi: ${when}.`,
    neverSynced: "Kalenteria ei ole vielä synkronoitu.",
    failSubject: (channel, property) => `Kanavan ${channel} kalenteri ei synkronoidu: ${property}`,
  },
};

const en: ChannelsText = {
  title: "Channels",
  loadFailed: "We couldn't load your calendar connections. Reload the page. If it keeps happening, get in touch with us.",
  channels: {
    airbnb: {
      name: "Airbnb",
      steps: [
        "Open the listing in Airbnb and go to Calendar.",
        "Choose Availability and find “Connect calendars”.",
        "Choose “Export calendar” and copy the link.",
      ],
      importAt: "Calendar → Availability → Connect calendars → Import calendar",
    },
    booking: {
      name: "Booking.com",
      steps: [
        "Sign in to the Booking.com extranet and open Calendar.",
        "Choose “Sync calendars”.",
        "Choose to export the calendar and copy the link.",
      ],
      importAt: "Calendar → Sync calendars → Add calendar (import)",
    },
    vrbo: {
      name: "Vrbo",
      steps: ["Open the listing's calendar in Vrbo.", "Find the option to import and export calendars.", "Copy the export link."],
      importAt: "Calendar → Import and export → Import calendar",
    },
    other: {
      name: "Other calendar",
      steps: ["Find the calendar's export link (iCal or .ics) in the service.", "Copy the link. It must start with https://."],
      importAt: "the option to import a calendar (iCal)",
    },
  },
  directChannel: "Direct",
  removedCalendar: "Removed calendar",
  ago: {
    never: "never",
    justNow: "just now",
    min: (n) => `${n} min ago`,
    hours: (n) => `${n} h ago`,
    days: (n) => `${n} days ago`,
  },
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Select and copy it yourself",
  networkError: "Couldn't reach the server. Check your connection and try again.",
  networkErrorShort: "Couldn't reach the server. Try again.",
  changes: (created, updated, cancelled) =>
    [created && `${created} new`, updated && `${updated} changed`, cancelled && `${cancelled} removed`].filter(Boolean).join(", "),
  syncFailed: (failed, total, error) => `${failed} of ${total} calendars couldn't be fetched${error ? `: ${error}` : "."}`,
  syncNone: "No calendars to sync.",
  syncDone: (n, changes) => `Synced ${n} ${n === 1 ? "calendar" : "calendars"}. ${changes ? `Changes: ${changes}.` : "No changes."}`,
  removedOk: (removed) => `The calendar has been removed.${removed ? ` ${removed} upcoming ${removed === 1 ? "stay" : "stays"} from it ${removed === 1 ? "has" : "have"} been taken out of your calendar.` : ""}`,
  rotatedOk: "A new address has been created. Remember to paste it in at the channels, as the old one no longer works.",
  syncAll: "Sync all now",
  connect: "Connect calendar",
  intro:
    "Calendar sync (iCal) only syncs which dates are taken. Prices, guest names and messages don't come along, and the channels fetch your calendar with a delay (often one to three hours), so a double booking can still happen if two guests book close together.",
  demoNotice:
    "Demo: calendars marked “Example” aren't real and aren't fetched from Airbnb or Booking.com. You can paste in a real, public iCal address to try it out. Everything resets when the server restarts.",
  staleTitle: "The calendars haven't synced for over 30 minutes",
  staleText: (ago) =>
    `The oldest calendar was last synced ${ago}. We've started a sync now. If this warning is still here when you reload the page in a couple of minutes, the automatic sync isn't running. Press “Sync all now” and let us know.`,
  conflictsLabel: "Double bookings",
  noOverlap: (ago) => `No overlaps found between the calendars. Last synced ${ago}.`,
  noProperties: "Add a property first. Then you can connect calendars from Airbnb, Booking.com and Vrbo to it.",
  noCalendars: "No calendars connected. Bookings from Airbnb, Booking.com and other channels won't show here until you connect their calendar.",
  badgeExample: "Example (demo)",
  badgeDirect: "Direct connection",
  badgeError: "Error",
  badgeOk: "OK",
  badgeNotSynced: "Not synced yet",
  badgeCheck: "Check",
  lastSynced: (ago) => `Last synced ${ago}`,
  noUpcoming: "no upcoming stays",
  upcoming: (reservations, blocks) =>
    `${reservations} upcoming ${reservations === 1 ? "stay" : "stays"}${blocks ? ` and ${blocks} ${blocks === 1 ? "block" : "blocks"}` : ""}`,
  attempts: (n) => ` (${n} attempts in a row)`,
  lastAttempt: (ago) => ` Last tried ${ago}.`,
  errorLasts: "As long as the error lasts, we won't see new bookings from this channel.",
  syncNow: "Sync now",
  remove: "Remove",
  exportTitle: "Your calendar out to the channels",
  exportText:
    "Paste this address in at Airbnb, Booking.com and other channels. They will then block the dates that are taken here, including direct bookings and blocks you add yourself. Without this, the sync only goes one way.",
  exportAria: (name) => `Export address for ${name}`,
  exportAriaShort: "Export address",
  newAddress: "Create new address",
  exportSecret: "The address is secret: anyone who has it can see which dates are taken (not names or prices).",
  exportLocal: " You're running locally right now, so the channels can't reach this address until the app is online.",
  exportNoAccess: "Only the owner and administrators can see and copy the address.",
  missingUnits: (names) => `Can't be connected yet (no rental unit): ${names}.`,
  logTitle: "Sync log",
  logEmpty: "No changes recorded yet. The log shows syncs that led to changes or errors.",
  logFirst: "First sync, no stays",
  channexTitle: "Direct channel connection (Channex)",
  channexOn: "Turned on",
  channexEnabled: "Direct connection is turned on for this installation.",
  channexNone: "No properties are connected yet. We set up the connection together with you.",
  channexCount: (n) =>
    `${n} ${n === 1 ? "property is" : "properties are"} connected. Bookings, prices and availability then go directly, without the iCal delay.`,
  channexOff:
    "Direct connection to Airbnb, Booking.com and Expedia with prices, guest details and updates within seconds isn't available yet. For now, calendar sync (iCal) is used as described above.",
  removeTitle: (channel) => `Remove the calendar from ${channel}?`,
  removeText: (property, upcoming) =>
    `${property}: we'll stop fetching this calendar. ${
      upcoming > 0
        ? `${upcoming} upcoming stays and blocks that came from it will be taken out of your calendar, so the dates become available on your side.`
        : "It has no upcoming stays in your calendar."
    } Stays that are over will remain. Your own bookings aren't touched.`,
  removeConfirm: "Remove calendar",
  rotateTitle: "Create a new export address?",
  rotateText: (name) =>
    `The old address for ${name} stops working straight away. Channels using it won't get updates until you've pasted the new address in with them.`,
  conflict: {
    double: "Possible double booking",
    echo: "Same dates in two calendars",
    overlap: (from, to, nights) => `Overlap ${from} to ${to} (${nights} ${nights === 1 ? "night" : "nights"}).`,
    range: (from, to) => `${from} to ${to}`,
    autoClear: "The warning clears by itself once one of the stays has been moved or cancelled and the calendars have synced.",
    viaDirect: "direct connection",
    viaCalendar: "calendar",
    localBlock: "Block you added yourself",
    ownerStay: "Owner stay",
    directBooking: "Direct booking",
    channelBooking: (channel) => `${channel} booking`,
    adviceLocalBlock:
      "You've blocked these nights on your side, but a channel still has a booking. Decide whether the guest can come, and move or cancel with the channel if not.",
    adviceEcho: "The dates are identical in two calendars. It could be the same stay shown twice, or two different guests. Open both channels and check.",
    adviceDouble:
      "Two guests may have booked the same nights. Open both bookings, keep the one that was made first, and contact customer service at the other channel to move or cancel without a fee.",
    adviceBookingCom:
      "Booking.com shows bookings and closed dates the same way in the calendar, so check in Booking.com whether this is a real reservation.",
  },
  modal: {
    title: "Connect calendar",
    close: "Close",
    pasteUrl: "Paste the iCal address from the channel.",
    connectedEmpty: "The calendar is connected. It has no stays right now.",
    found: (n) => `Found ${n} ${n === 1 ? "stay" : "stays"} in the calendar.`,
    foundDetail: (reservations, blocks) =>
      `${reservations} ${reservations === 1 ? "booking" : "bookings"}${blocks ? ` and ${blocks} ${blocks === 1 ? "block" : "blocks"}` : ""}. They're now in your calendar and update automatically.`,
    conflicts: (n) =>
      `${n === 1 ? "One stay overlaps" : `${n} stays overlap`} with something already in your calendar. See the warning at the top of the page.`,
    nextStep: (channel) => `Next step: give ${channel} your calendar`,
    nextStepText: (channel, importAt) =>
      `For ${channel} to block dates that are taken on your side, paste this address in with them under ${importAt}. The menus may be named slightly differently.`,
    done: "Done",
    property: "Property",
    channel: "Channel",
    howTo: (channel) => `How to find the address${channel ? ` at ${channel}` : ""}`,
    menusChange: (channel) => `The menus at ${channel} change from time to time. Look for “export calendar” or “iCal”.`,
    urlLabel: "iCal address from the channel",
    cancel: "Cancel",
    fetching: "Fetching the calendar …",
    submit: "Connect and fetch",
  },
  errors: {
    generic: "Something went wrong. Try again.",
    no_access: "Only the owner and administrators can change calendar connections.",
    not_signed_in: "You need to be signed in.",
    pick_channel: "Choose a channel.",
    property_not_found: "Couldn't find the property.",
    property_no_unit: "The property has no rental unit. Open the property and save it first.",
    calendar_not_found: "Couldn't find the calendar.",
  },
  stored: {
    "Ukjent kanal": "Unknown channel",
    "Lim inn iCal-adressen fra kanalen.": "Paste the iCal address from the channel.",
    "Adressen er for lang.": "The address is too long.",
    "Ugyldig lenke": "Invalid link",
    "Dette er din egen eksportadresse. Den skal limes inn hos kanalen. Her limer du inn adressen du får fra kanalen.":
      "This is your own export address. It should be pasted in at the channel. Here you paste the address you get from the channel.",
    "Denne kalenderen er allerede koblet til eiendommen.": "This calendar is already connected to the property.",
    "Kunne ikke lese kalenderen.": "Couldn't read the calendar.",
    "Fant ikke kalenderen.": "Couldn't find the calendar.",
    "Lenken må bruke https": "The link must use https",
    "Lenken må bruke https (begynne med https://)": "The link must use https (start with https://)",
    "Lenken peker til en intern adresse": "The link points to an internal address",
    "Lenken kan ikke ha brukernavn/passord": "The link can't contain a username or password",
    "Lenken kan ikke bruke en egen port": "The link can't use a custom port",
    "Fant ikke nettstedet i lenken. Sjekk at adressen er riktig.": "Couldn't find the website in the link. Check that the address is correct.",
    "Omdirigering uten mål": "Redirect without a destination",
    "Ingen respons": "No response",
    "For mange omdirigeringer": "Too many redirects",
    "Kalenderen er for stor": "The calendar is too large",
    "Kanalen svarte ikke innen 15 sekunder": "The channel didn't respond within 15 seconds",
    "Kanalen ber oss vente litt (429). Vi prøver igjen ved neste synk.": "The channel is asking us to wait a little (429). We'll try again at the next sync.",
    "Mangler BEGIN:VCALENDAR – er dette en iCal-lenke?": "BEGIN:VCALENDAR is missing – is this an iCal link?",
    "Koblingen mangler iCal-lenke": "The connection has no iCal link",
  },
  storedFn: {
    rejected: (status) => `The channel rejected the link (${status}). Create a new export link at the channel and paste it in again.`,
    notFound: (status) => `The channel can't find the calendar (${status}). The link has probably been changed or deleted at the channel.`,
    trouble: (status) => `The channel is having problems right now (${status}). We'll try again at the next sync.`,
    answered: (status) => `The channel responded with ${status}`,
    fetchFailed: (detail) => `Couldn't fetch the calendar: ${detail}`,
    emptyGuard: (n) => `The calendar from the channel was empty, but we had ${n} upcoming stays. Not cancelling automatically.`,
    hasChannel: (channel) => `The property already has a calendar from ${channel}. Remove it first if you want to change the address.`,
    providerOff: (provider) => `${provider} isn't turned on`,
  },
  mail: {
    intro: (title, property) => `${title} at ${property}.`,
    overlap: (from, to, nights) => `Overlap: ${from} to ${to} (${nights} ${nights === 1 ? "night" : "nights"}).`,
    stay: (n, label, from, to) => `${n}. ${label}: ${from} to ${to}`,
    details: (link) => `See details: ${link}`,
    open: "Open the channels page",
    conflictSubject: (title, property, from, to) => `${title}: ${property}, ${from} to ${to}`,
    unit: "Unit",
    theProperty: "the property",
    failIntro: (channel, property, n) => `The calendar from ${channel} for ${property} couldn't be fetched ${n} times in a row.`,
    failError: (error) => `The error: ${error ?? "unknown"}`,
    failAdvice: (channel) =>
      `As long as this lasts, we won't see new bookings from ${channel}, and you could get a double booking. Check that the address is still correct at the channel, or remove the calendar and paste in a new one.`,
    lastOk: (when) => `Last successful sync: ${when}.`,
    neverSynced: "The calendar hasn't been synced yet.",
    failSubject: (channel, property) => `The calendar from ${channel} isn't syncing: ${property}`,
  },
};

export const channelsText: Record<Locale, ChannelsText> = { nb, sv, da, fi, en };

/** Norske lagrede feil med variable deler, og hvilken oversettelse de hører til. */
const STORED_PATTERNS: [RegExp, keyof ChannelsText["storedFn"]][] = [
  [/^Kanalen avviste lenken \((\d+)\)\./, "rejected"],
  [/^Kanalen finner ikke kalenderen \((\d+)\)\./, "notFound"],
  [/^Kanalen har problemer akkurat nå \((\d+)\)\./, "trouble"],
  [/^Kanalen svarte (\d+)$/, "answered"],
  [/^Kunne ikke hente kalenderen: (.*)$/, "fetchFailed"],
  [/^Kalenderen fra kanalen var tom, men vi hadde (\d+) kommende opphold\./, "emptyGuard"],
  [/^Eiendommen har allerede en kalender fra (.+?)\. Fjern den først/, "hasChannel"],
  [/^(\S+) er ikke slått på$/, "providerOff"],
];

/**
 * Oversetter en feil fra kanalsiden: enten en kode fra server actions, eller en feiltekst
 * som er lagret på norsk ved synk (channel_connections.last_error, synkloggen). Ukjent tekst vises som den er.
 */
export function channelErrorText(locale: Locale, raw: string): string {
  const t = channelsText[locale] ?? nb;
  if (Object.prototype.hasOwnProperty.call(t.errors, raw)) return t.errors[raw as keyof ChannelsText["errors"]];
  if (locale === "nb") return raw;
  if (Object.prototype.hasOwnProperty.call(t.stored, raw)) return t.stored[raw as keyof ChannelsText["stored"]];
  for (const [re, key] of STORED_PATTERNS) {
    const m = re.exec(raw);
    if (m) return t.storedFn[key](m[1]);
  }
  return raw;
}

/** Hvor et opphold i en konflikt kommer fra (settes av src/lib/channels/manage.ts). */
export type ConflictOrigin =
  | { type: "imported"; via: "direct" | "calendar" }
  | { type: "block" }
  | { type: "owner_stay" }
  | { type: "booking"; direct: boolean; code: string | null };

export type ConflictAdviceKey = "localBlock" | "echo" | "double" | "bookingCom";

/** Kanalnavn til visning. Merkenavn er like på alle språk. */
export function channelName(t: ChannelsText, channel: string | null, fallback?: string): string {
  if (channel === null) return t.removedCalendar;
  if (channel === "other") return t.channels.other.name;
  if (channel === "direct") return t.directChannel;
  if (channel === "airbnb" || channel === "booking" || channel === "vrbo") return t.channels[channel].name;
  if (channel === "expedia") return "Expedia";
  if (channel === "google") return "Google";
  return fallback ?? channel;
}

/** Kort beskrivelse av et opphold i en konflikt, f.eks. «Airbnb (kalender)» eller «Direktebooking FJ1234». */
export function conflictStayLabel(t: ChannelsText, stay: { channel: string; origin: ConflictOrigin }): string {
  const o = stay.origin;
  const c = t.conflict;
  if (o.type === "imported") return `${channelName(t, stay.channel)} (${o.via === "direct" ? c.viaDirect : c.viaCalendar})`;
  if (o.type === "block") return c.localBlock;
  if (o.type === "owner_stay") return c.ownerStay;
  return `${o.direct ? c.directBooking : c.channelBooking(channelName(t, stay.channel))}${o.code ? ` ${o.code}` : ""}`;
}

/** Rådet til verten ved en konflikt, satt sammen av nøklene fra serveren. */
export function conflictAdvice(t: ChannelsText, keys: ConflictAdviceKey[]): string {
  const c = t.conflict;
  const text: Record<ConflictAdviceKey, string> = { localBlock: c.adviceLocalBlock, echo: c.adviceEcho, double: c.adviceDouble, bookingCom: c.adviceBookingCom };
  return keys.map((k) => text[k]).join(" ");
}
