/**
 * Tekstene for abonnementssiden (/app/abonnement), på de fem språkene.
 * Plannavnene (Start, Proff, Byrå) oversettes ikke. Prisen er i norske kroner på alle språk.
 * Norsk plantekst skal være lik PLANS i src/lib/billing/plans.ts (sjekkes i testen).
 */
import type { Locale } from "@/i18n/config";

const nb = {
  title: "Abonnement",
  noPlan: "Ingen plan",

  notice: {
    demoPortal: "Demomodus: kundeportalen åpnes når Stripe er koblet til.",
    thanks: "Takk! Betalingen er mottatt. Abonnementet aktiveres i løpet av noen sekunder: last siden på nytt.",
    updated: "Abonnementet er oppdatert.",
    cancelled: "Kjøpet ble avbrutt. Ingenting er belastet.",
  },

  state: {
    noneTitle: "Dere har ikke et aktivt abonnement.",
    noneBig: (units: number) => `Med ${units} enheter får dere pris etter avtale. Be om tilbud under.`,
    noneSmall: "Velg Start under for å ta i bruk tjenesten. Har dere flere enn 3 enheter, ber dere om tilbud.",
    pastDueTitle: "Siste betaling for abonnementet feilet.",
    pastDueText: "Oppdater kortet under «Kort, kvitteringer og oppsigelse» for å holde abonnementet i gang.",
    endedTitle: "Abonnementet er avsluttet.",
    endedText: "Velg en plan under for å starte igjen.",
    ending: (date: string) => `Abonnementet er sagt opp og avsluttes ${date}. Du kan angre under «Kort, kvitteringer og oppsigelse».`,
    /** «Dere har <b>Start</b> for 2 enheter. Neste faktura 1. januar 2027.» */
    youHave: "Dere har",
    forUnits: (n: number) => `for ${n} ${n === 1 ? "enhet" : "enheter"}`,
    nextInvoice: (date: string) => `. Neste faktura ${date}.`,
    agreedPrice: " Prisen følger avtalen deres. Ta kontakt for å endre den.",
  },

  footer: (product: string) =>
    `Alle priser er ekskl. mva. Kortgebyret til Stripe kommer i tillegg til gebyret på direktebookinger. Faktura og kvittering for abonnementet sendes på e-post fra Stripe på vegne av ${product}.`,

  picker: {
    unitsHere: "Enheter hos dere:",
    portal: "Kort, kvitteringer og oppsigelse",
    yourPlan: "Din plan",
    priceOnRequest: "Pris etter avtale",
    perUnitMonth: "per enhet per måned",
    totalLine: (total: string, n: number) => `${total} per måned for ${n} ${n === 1 ? "enhet" : "enheter"}, ekskl. mva`,
    appliesTo: (max: number) => `Gjelder 1–${max} enheter`,
    active: "Aktiv",
    updateTo: (n: number) => `Oppdater til ${n} enheter`,
    choose: (plan: string) => `Velg ${plan}`,
    seeOffer: "Se tilbudet over",
    haveAgreement: "Dere har avtale",
    requestSent: "Forespørsel sendt",
    requestQuote: "Be om tilbud",
    error: "Noe gikk galt. Prøv igjen.",
    requestReceived: "Vi har fått forespørselen. Tilbudet dukker opp her når det er klart.",
  },

  plans: {
    starter: {
      tagline: "For deg med 1–3 enheter",
      features: ["1–3 enheter", "Egen bookingside med kortbetaling", "1 % gebyr på direktebookinger, kortgebyr kommer i tillegg", "Ingen provisjon på bookinger fra kanalene"],
    },
    pro: {
      tagline: "For 3–100 enheter, pris etter avtale",
      features: ["3–100 enheter", "Egen bookingside med kortbetaling", "0,5 % gebyr på direktebookinger, kortgebyr kommer i tillegg", "Pris tilpasset bedriften"],
    },
    business: {
      tagline: "For forvaltere med mange enheter, pris etter avtale",
      features: ["3–500+ enheter", "Egen bookingside med kortbetaling", "Ingen gebyr på direktebookinger (0 %), kortgebyr kommer i tillegg", "Pris tilpasset bedriften"],
    },
  },

  offer: {
    to: (customer: string) => `Tilbud til ${customer}`,
    validUntil: (date: string) => `Gyldig til ${date}`,
    month: "mnd",
    year: "år",
    exVat: (per: string) => `/ ${per} ekskl. mva`,
    summary: (plan: string, units: number) => `${plan} for ${units} enheter`,
    perUnit: (amount: string, per: string) => ` (${amount} per enhet per ${per})`,
    flat: ", fast pris",
    fee: (pct: string) => `Gebyr på direktebooking: ${pct} %`,
    accept: "Godta tilbudet",
    error: "Noe gikk galt",
  },

  quote: {
    title: "Be om tilbud",
    intro: "Fortell litt om dere, så lager vi en pris som passer.",
    units: "Antall enheter",
    name: "Navn",
    email: "E-post",
    phone: "Telefon",
    need: "Hva trenger dere?",
    needPlaceholder: "Kanaler dere bruker, antall eiere, behov for integrasjoner …",
    error: "Kunne ikke sende",
    cancel: "Avbryt",
    sending: "Sender…",
    send: "Send forespørsel",
  },
};

export type BillingText = typeof nb;

const sv: BillingText = {
  title: "Abonnemang",
  noPlan: "Ingen plan",

  notice: {
    demoPortal: "Demoläge: kundportalen öppnas när Stripe är anslutet.",
    thanks: "Tack! Betalningen är mottagen. Abonnemanget aktiveras inom några sekunder: ladda om sidan.",
    updated: "Abonnemanget är uppdaterat.",
    cancelled: "Köpet avbröts. Inget har debiterats.",
  },

  state: {
    noneTitle: "Ni har inget aktivt abonnemang.",
    noneBig: (units) => `Med ${units} enheter får ni pris enligt offert. Begär offert nedan.`,
    noneSmall: "Välj Start nedan för att börja använda tjänsten. Har ni fler än 3 enheter begär ni offert.",
    pastDueTitle: "Den senaste betalningen för abonnemanget misslyckades.",
    pastDueText: "Uppdatera kortet under ”Kort, kvitton och uppsägning” för att hålla abonnemanget igång.",
    endedTitle: "Abonnemanget är avslutat.",
    endedText: "Välj en plan nedan för att börja igen.",
    ending: (date) => `Abonnemanget är uppsagt och avslutas ${date}. Du kan ångra dig under ”Kort, kvitton och uppsägning”.`,
    youHave: "Ni har",
    forUnits: (n) => `för ${n} ${n === 1 ? "enhet" : "enheter"}`,
    nextInvoice: (date) => `. Nästa faktura ${date}.`,
    agreedPrice: " Priset följer ert avtal. Kontakta oss om ni vill ändra det.",
  },

  footer: (product) =>
    `Alla priser är exkl. moms. Stripes kortavgift tillkommer utöver avgiften på direktbokningar. Faktura och kvitto för abonnemanget skickas med e-post från Stripe på uppdrag av ${product}.`,

  picker: {
    unitsHere: "Enheter hos er:",
    portal: "Kort, kvitton och uppsägning",
    yourPlan: "Din plan",
    priceOnRequest: "Pris enligt offert",
    perUnitMonth: "per enhet per månad",
    totalLine: (total, n) => `${total} per månad för ${n} ${n === 1 ? "enhet" : "enheter"}, exkl. moms`,
    appliesTo: (max) => `Gäller 1–${max} enheter`,
    active: "Aktiv",
    updateTo: (n) => `Uppdatera till ${n} enheter`,
    choose: (plan) => `Välj ${plan}`,
    seeOffer: "Se offerten ovan",
    haveAgreement: "Ni har avtal",
    requestSent: "Förfrågan skickad",
    requestQuote: "Begär offert",
    error: "Något gick fel. Försök igen.",
    requestReceived: "Vi har fått förfrågan. Offerten dyker upp här när den är klar.",
  },

  plans: {
    starter: {
      tagline: "För dig med 1–3 enheter",
      features: ["1–3 enheter", "Egen bokningssida med kortbetalning", "1 % avgift på direktbokningar, kortavgift tillkommer", "Ingen provision på bokningar från kanalerna"],
    },
    pro: {
      tagline: "För 3–100 enheter, pris enligt offert",
      features: ["3–100 enheter", "Egen bokningssida med kortbetalning", "0,5 % avgift på direktbokningar, kortavgift tillkommer", "Pris anpassat efter företaget"],
    },
    business: {
      tagline: "För förvaltare med många enheter, pris enligt offert",
      features: ["3–500+ enheter", "Egen bokningssida med kortbetalning", "Ingen avgift på direktbokningar (0 %), kortavgift tillkommer", "Pris anpassat efter företaget"],
    },
  },

  offer: {
    to: (customer) => `Offert till ${customer}`,
    validUntil: (date) => `Giltig till ${date}`,
    month: "mån",
    year: "år",
    exVat: (per) => `/ ${per} exkl. moms`,
    summary: (plan, units) => `${plan} för ${units} enheter`,
    perUnit: (amount, per) => ` (${amount} per enhet per ${per})`,
    flat: ", fast pris",
    fee: (pct) => `Avgift på direktbokning: ${pct} %`,
    accept: "Godkänn offerten",
    error: "Något gick fel",
  },

  quote: {
    title: "Begär offert",
    intro: "Berätta lite om er, så tar vi fram ett pris som passar.",
    units: "Antal enheter",
    name: "Namn",
    email: "E-post",
    phone: "Telefon",
    need: "Vad behöver ni?",
    needPlaceholder: "Kanaler ni använder, antal ägare, behov av integrationer …",
    error: "Det gick inte att skicka",
    cancel: "Avbryt",
    sending: "Skickar…",
    send: "Skicka förfrågan",
  },
};

const da: BillingText = {
  title: "Abonnement",
  noPlan: "Ingen plan",

  notice: {
    demoPortal: "Demotilstand: kundeportalen åbnes, når Stripe er tilsluttet.",
    thanks: "Tak! Betalingen er modtaget. Abonnementet aktiveres inden for få sekunder: genindlæs siden.",
    updated: "Abonnementet er opdateret.",
    cancelled: "Købet blev afbrudt. Der er ikke trukket noget.",
  },

  state: {
    noneTitle: "I har ikke et aktivt abonnement.",
    noneBig: (units) => `Med ${units} enheder får I pris efter aftale. Bed om et tilbud nedenfor.`,
    noneSmall: "Vælg Start nedenfor for at tage tjenesten i brug. Har I flere end 3 enheder, beder I om et tilbud.",
    pastDueTitle: "Den seneste betaling for abonnementet mislykkedes.",
    pastDueText: "Opdater kortet under »Kort, kvitteringer og opsigelse« for at holde abonnementet i gang.",
    endedTitle: "Abonnementet er afsluttet.",
    endedText: "Vælg en plan nedenfor for at starte igen.",
    ending: (date) => `Abonnementet er opsagt og slutter ${date}. Du kan fortryde under »Kort, kvitteringer og opsigelse«.`,
    youHave: "I har",
    forUnits: (n) => `til ${n} ${n === 1 ? "enhed" : "enheder"}`,
    nextInvoice: (date) => `. Næste faktura ${date}.`,
    agreedPrice: " Prisen følger jeres aftale. Kontakt os for at ændre den.",
  },

  footer: (product) =>
    `Alle priser er ekskl. moms. Stripes kortgebyr kommer oven i gebyret på direkte bookinger. Faktura og kvittering for abonnementet sendes på e-mail fra Stripe på vegne af ${product}.`,

  picker: {
    unitsHere: "Enheder hos jer:",
    portal: "Kort, kvitteringer og opsigelse",
    yourPlan: "Din plan",
    priceOnRequest: "Pris efter aftale",
    perUnitMonth: "pr. enhed pr. måned",
    totalLine: (total, n) => `${total} pr. måned for ${n} ${n === 1 ? "enhed" : "enheder"}, ekskl. moms`,
    appliesTo: (max) => `Gælder 1–${max} enheder`,
    active: "Aktiv",
    updateTo: (n) => `Opdater til ${n} enheder`,
    choose: (plan) => `Vælg ${plan}`,
    seeOffer: "Se tilbuddet ovenfor",
    haveAgreement: "I har en aftale",
    requestSent: "Forespørgsel sendt",
    requestQuote: "Bed om tilbud",
    error: "Noget gik galt. Prøv igen.",
    requestReceived: "Vi har modtaget forespørgslen. Tilbuddet dukker op her, når det er klar.",
  },

  plans: {
    starter: {
      tagline: "Til dig med 1–3 enheder",
      features: ["1–3 enheder", "Egen bookingside med kortbetaling", "1 % gebyr på direkte bookinger, kortgebyr kommer oveni", "Ingen provision på bookinger fra kanalerne"],
    },
    pro: {
      tagline: "Til 3–100 enheder, pris efter aftale",
      features: ["3–100 enheder", "Egen bookingside med kortbetaling", "0,5 % gebyr på direkte bookinger, kortgebyr kommer oveni", "Pris tilpasset virksomheden"],
    },
    business: {
      tagline: "Til administratorer med mange enheder, pris efter aftale",
      features: ["3–500+ enheder", "Egen bookingside med kortbetaling", "Intet gebyr på direkte bookinger (0 %), kortgebyr kommer oveni", "Pris tilpasset virksomheden"],
    },
  },

  offer: {
    to: (customer) => `Tilbud til ${customer}`,
    validUntil: (date) => `Gyldigt til ${date}`,
    month: "md.",
    year: "år",
    exVat: (per) => `/ ${per} ekskl. moms`,
    summary: (plan, units) => `${plan} til ${units} enheder`,
    perUnit: (amount, per) => ` (${amount} pr. enhed pr. ${per})`,
    flat: ", fast pris",
    fee: (pct) => `Gebyr på direkte booking: ${pct} %`,
    accept: "Acceptér tilbuddet",
    error: "Noget gik galt",
  },

  quote: {
    title: "Bed om tilbud",
    intro: "Fortæl lidt om jer, så laver vi en pris, der passer.",
    units: "Antal enheder",
    name: "Navn",
    email: "E-mail",
    phone: "Telefon",
    need: "Hvad har I brug for?",
    needPlaceholder: "Kanaler I bruger, antal ejere, behov for integrationer …",
    error: "Kunne ikke sende",
    cancel: "Annuller",
    sending: "Sender…",
    send: "Send forespørgsel",
  },
};

const fi: BillingText = {
  title: "Tilaus",
  noPlan: "Ei tilausta",

  notice: {
    demoPortal: "Demotila: asiakasportaali avautuu, kun Stripe on yhdistetty.",
    thanks: "Kiitos! Maksu on vastaanotettu. Tilaus aktivoituu muutamassa sekunnissa: lataa sivu uudelleen.",
    updated: "Tilaus on päivitetty.",
    cancelled: "Osto keskeytettiin. Mitään ei veloitettu.",
  },

  state: {
    noneTitle: "Teillä ei ole voimassa olevaa tilausta.",
    noneBig: (units) => `Kun kohteita on ${units}, hinta sovitaan erikseen. Pyydä tarjous alta.`,
    noneSmall: "Valitse alta Start, niin pääsette käyttämään palvelua. Jos kohteita on yli 3, pyytäkää tarjous.",
    pastDueTitle: "Tilauksen viimeisin maksu epäonnistui.",
    pastDueText: "Päivitä kortti kohdassa ”Kortti, kuitit ja irtisanominen”, jotta tilaus pysyy voimassa.",
    endedTitle: "Tilaus on päättynyt.",
    endedText: "Valitse alta taso aloittaaksesi uudelleen.",
    ending: (date) => `Tilaus on irtisanottu ja päättyy ${date}. Voit perua irtisanomisen kohdassa ”Kortti, kuitit ja irtisanominen”.`,
    youHave: "Tasonne on",
    forUnits: (n) => `(${n} ${n === 1 ? "kohde" : "kohdetta"})`,
    nextInvoice: (date) => `. Seuraava lasku ${date}.`,
    agreedPrice: " Hinta on sopimuksenne mukainen. Ota yhteyttä, jos haluatte muuttaa sitä.",
  },

  footer: (product) =>
    `Kaikki hinnat ovat ilman ALV:tä. Stripen korttimaksun kulut tulevat suoravarausten maksun lisäksi. Tilauksen lasku ja kuitti lähetetään sähköpostitse Stripestä palvelun ${product} puolesta.`,

  picker: {
    unitsHere: "Kohteita teillä:",
    portal: "Kortti, kuitit ja irtisanominen",
    yourPlan: "Nykyinen taso",
    priceOnRequest: "Hinta sopimuksen mukaan",
    perUnitMonth: "per kohde kuukaudessa",
    totalLine: (total, n) => `${total} kuukaudessa, ${n} ${n === 1 ? "kohde" : "kohdetta"}, ilman ALV:tä`,
    appliesTo: (max) => `Koskee 1–${max} kohdetta`,
    active: "Käytössä",
    updateTo: (n) => `Päivitä ${n} kohteelle`,
    choose: (plan) => `Valitse ${plan}`,
    seeOffer: "Katso tarjous yllä",
    haveAgreement: "Teillä on sopimus",
    requestSent: "Pyyntö lähetetty",
    requestQuote: "Pyydä tarjous",
    error: "Jokin meni vikaan. Yritä uudelleen.",
    requestReceived: "Olemme saaneet pyynnön. Tarjous ilmestyy tänne, kun se on valmis.",
  },

  plans: {
    starter: {
      tagline: "Sinulle, jolla on 1–3 kohdetta",
      features: ["1–3 kohdetta", "Oma varaussivu korttimaksulla", "1 % maksu suoravarauksista, korttimaksun kulut tulevat lisäksi", "Ei provisiota kanavien kautta tulevista varauksista"],
    },
    pro: {
      tagline: "3–100 kohteelle, hinta sopimuksen mukaan",
      features: ["3–100 kohdetta", "Oma varaussivu korttimaksulla", "0,5 % maksu suoravarauksista, korttimaksun kulut tulevat lisäksi", "Yritykselle räätälöity hinta"],
    },
    business: {
      tagline: "Hallinnoijille, joilla on paljon kohteita, hinta sopimuksen mukaan",
      features: ["3–500+ kohdetta", "Oma varaussivu korttimaksulla", "Ei maksua suoravarauksista (0 %), korttimaksun kulut tulevat lisäksi", "Yritykselle räätälöity hinta"],
    },
  },

  offer: {
    to: (customer) => `Tarjous: ${customer}`,
    validUntil: (date) => `Voimassa ${date} asti`,
    month: "kk",
    year: "vuosi",
    exVat: (per) => `/ ${per}, ilman ALV:tä`,
    summary: (plan, units) => `${plan}, ${units} kohdetta`,
    perUnit: (amount, per) => ` (${amount} per kohde / ${per})`,
    flat: ", kiinteä hinta",
    fee: (pct) => `Maksu suoravarauksesta: ${pct} %`,
    accept: "Hyväksy tarjous",
    error: "Jokin meni vikaan",
  },

  quote: {
    title: "Pyydä tarjous",
    intro: "Kerro hieman toiminnastanne, niin teemme teille sopivan hinnan.",
    units: "Kohteiden määrä",
    name: "Nimi",
    email: "Sähköposti",
    phone: "Puhelin",
    need: "Mitä tarvitsette?",
    needPlaceholder: "Käyttämänne kanavat, omistajien määrä, integraatiotarpeet …",
    error: "Lähetys epäonnistui",
    cancel: "Peruuta",
    sending: "Lähetetään…",
    send: "Lähetä pyyntö",
  },
};

const en: BillingText = {
  title: "Subscription",
  noPlan: "No plan",

  notice: {
    demoPortal: "Demo mode: the customer portal opens once Stripe is connected.",
    thanks: "Thank you! The payment has been received. The subscription is activated within a few seconds: reload the page.",
    updated: "The subscription has been updated.",
    cancelled: "The purchase was cancelled. Nothing has been charged.",
  },

  state: {
    noneTitle: "You do not have an active subscription.",
    noneBig: (units) => `With ${units} units, your price is set by agreement. Request a quote below.`,
    noneSmall: "Choose Start below to begin using the service. If you have more than 3 units, request a quote.",
    pastDueTitle: "The latest subscription payment failed.",
    pastDueText: "Update the card under “Card, receipts and cancellation” to keep the subscription running.",
    endedTitle: "The subscription has ended.",
    endedText: "Choose a plan below to start again.",
    ending: (date) => `The subscription has been cancelled and ends on ${date}. You can undo this under “Card, receipts and cancellation”.`,
    youHave: "You are on",
    forUnits: (n) => `for ${n} ${n === 1 ? "unit" : "units"}`,
    nextInvoice: (date) => `. Next invoice ${date}.`,
    agreedPrice: " The price follows your agreement. Get in touch to change it.",
  },

  footer: (product) =>
    `All prices exclude VAT. Stripe's card fee comes on top of the fee on direct bookings. Invoices and receipts for the subscription are emailed by Stripe on behalf of ${product}.`,

  picker: {
    unitsHere: "Your units:",
    portal: "Card, receipts and cancellation",
    yourPlan: "Your plan",
    priceOnRequest: "Price on request",
    perUnitMonth: "per unit per month",
    totalLine: (total, n) => `${total} per month for ${n} ${n === 1 ? "unit" : "units"}, excl. VAT`,
    appliesTo: (max) => `Applies to 1–${max} units`,
    active: "Active",
    updateTo: (n) => `Update to ${n} units`,
    choose: (plan) => `Choose ${plan}`,
    seeOffer: "See the quote above",
    haveAgreement: "You have an agreement",
    requestSent: "Request sent",
    requestQuote: "Request a quote",
    error: "Something went wrong. Please try again.",
    requestReceived: "We have received your request. The quote will appear here when it is ready.",
  },

  plans: {
    starter: {
      tagline: "For you with 1–3 units",
      features: ["1–3 units", "Your own booking page with card payments", "1% fee on direct bookings, card fees come on top", "No commission on bookings from the channels"],
    },
    pro: {
      tagline: "For 3–100 units, price on request",
      features: ["3–100 units", "Your own booking page with card payments", "0.5% fee on direct bookings, card fees come on top", "Pricing tailored to your business"],
    },
    business: {
      tagline: "For managers with many units, price on request",
      features: ["3–500+ units", "Your own booking page with card payments", "No fee on direct bookings (0%), card fees come on top", "Pricing tailored to your business"],
    },
  },

  offer: {
    to: (customer) => `Quote for ${customer}`,
    validUntil: (date) => `Valid until ${date}`,
    month: "month",
    year: "year",
    exVat: (per) => `/ ${per} excl. VAT`,
    summary: (plan, units) => `${plan} for ${units} units`,
    perUnit: (amount, per) => ` (${amount} per unit per ${per})`,
    flat: ", fixed price",
    fee: (pct) => `Fee on direct bookings: ${pct}%`,
    accept: "Accept the quote",
    error: "Something went wrong",
  },

  quote: {
    title: "Request a quote",
    intro: "Tell us a little about your business and we will put together a price that fits.",
    units: "Number of units",
    name: "Name",
    email: "Email",
    phone: "Phone",
    need: "What do you need?",
    needPlaceholder: "Channels you use, number of owners, integrations you need …",
    error: "Could not send",
    cancel: "Cancel",
    sending: "Sending…",
    send: "Send request",
  },
};

export const billingText: Record<Locale, BillingText> = { nb, sv, da, fi, en };
