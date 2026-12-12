/** Tekstene for avtaler og depositum (/app/avtaler), på de fem språkene. Navn på avbestillingsreglene ligger i payments.ts (policyNames). */
import type { Locale } from "@/i18n/config";

const nb = {
  title: "Avtaler og depositum",
  tabs: { deposit: "Skadedekning", cancel: "Avbestilling", contract: "Leieavtaler" },
  error: "Noe gikk galt. Prøv igjen.",
  loading: "Henter …",
  saved: "Lagret",
  save: "Lagre",
  saving: "Lagrer …",
  inherit: "Følger standard",
  defaultAll: "Standard for alle eiendommer",
  perProperty: "Per eiendom",
  /** Valutaordet i skjermleser-etiketter («Skadegebyr i kroner»). */
  currencyWord: { kr: "kroner", eur: "euro" },

  holdStatus: {
    scheduled: "Planlagt",
    held: "Reservert på kort",
    released: "Frigitt",
    captured: "Trukket",
    failed: "Feilet",
    cancelled: "Avlyst",
  },

  holds: {
    title: "Depositum på bookinger",
    demo: "Demomodus: reservasjoner på kort simuleres. Ingen penger holdes av.",
    empty: "Ingen depositum ennå. Når en gjest booker en eiendom med depositum på bookingsiden, dukker reservasjonen opp her.",
    reservesOn: (date: string) => `reserveres ${date}`,
    releasesOn: (date: string) => `frigis ${date}`,
    retry: "Prøv igjen",
    reserveNow: "Reserver nå",
    cancel: "Avlys",
    release: "Frigi",
    capture: "Trekk",
    captured: (amount: string, reason: string | null) => `Trukket ${amount}${reason ? `: ${reason}` : ""}`,
    amount: (unit: string) => `Beløp (${unit})`,
    reason: "Begrunnelse (lagres)",
    reasonPlaceholder: "F.eks. knust vindu på soverom",
    captureFromCard: "Trekk fra kortet",
    captureNote: "Resten av reservasjonen frigis. Trekket kan ikke angres her.",
  },

  protection: {
    title: "Skadedekning på direktebooking",
    aria: "Skadedekning",
    none: "Ingen",
    fee: "Skadegebyr",
    deposit: "Depositum",
    feeAria: (currency: string) => `Skadegebyr i ${currency}`,
    depositAria: (currency: string) => `Depositum i ${currency}`,
    /** «Reserver [2] dager før innsjekk, frigi [3] dager etter utsjekk» */
    reserve: "Reserver",
    daysBeforeThenRelease: "dager før innsjekk, frigi",
    daysAfter: "dager etter utsjekk",
    daysBeforeAria: "Dager før innsjekk",
    daysAfterAria: "Dager etter utsjekk",
    feeLabel: "Skadegebyr:",
    feeText: "et fast beløp som egen linje i prisen. Gjesten betaler det sammen med oppholdet, og det refunderes ikke.",
    depositLabel: "Depositum:",
    depositText:
      "gjestens kort lagres ved bookingen, og beløpet reserveres på kortet noen dager før innsjekk. Det trekkes ikke med mindre du trekker det med en begrunnelse, og reservasjonen frigis automatisk etter utsjekk. Kortreservasjoner varer normalt bare rundt 7 dager, så lange opphold får ny reservasjon underveis.",
    amountsVat: (included: boolean) => `Beløpene er ${included ? "inkludert" : "ekskludert"} mva, som prisene dine ellers.`,
    stripeMissing: "Stripe er ikke koblet til ennå. Depositum og skadegebyr tas først når kortbetaling er satt opp under Betalingsoppsett.",
  },

  cancellation: {
    title: "Avbestillingsregel for direktebookinger",
    aria: "Avbestillingsregel",
    howTitle: "Slik brukes regelen",
    how: [
      "Gjesten ser regelen på bookingsiden og betalingssiden før betaling.",
      "Regelen som gjaldt da gjesten betalte, lagres på betalingen. Endrer du regelen senere, gjelder den bare nye bookinger.",
      "Når du avbestiller en direktebooking, regnes refusjonen ut fra regelen. Du kan velge å refundere et annet beløp.",
      "Bookinger fra Airbnb, Booking.com og andre kanaler følger kanalens egne regler.",
    ],
  },

  contract: {
    title: "Leieavtale med signering",
    comingSoon: "Kommer snart",
    text: "Utsending og signering av leieavtale er ikke klart ennå. Avbestillingsregelen og eventuelt depositum vises for gjesten før betaling allerede nå.",
  },
};

export type AgreementsText = typeof nb;

const sv: AgreementsText = {
  title: "Avtal och deposition",
  tabs: { deposit: "Skadeskydd", cancel: "Avbokning", contract: "Hyresavtal" },
  error: "Något gick fel. Försök igen.",
  loading: "Hämtar …",
  saved: "Sparat",
  save: "Spara",
  saving: "Sparar …",
  inherit: "Följer standard",
  defaultAll: "Standard för alla boenden",
  perProperty: "Per boende",
  currencyWord: { kr: "kronor", eur: "euro" },

  holdStatus: {
    scheduled: "Planerad",
    held: "Reserverad på kortet",
    released: "Släppt",
    captured: "Dragen",
    failed: "Misslyckades",
    cancelled: "Inställd",
  },

  holds: {
    title: "Deposition på bokningar",
    demo: "Demoläge: reservationer på kort simuleras. Inga pengar hålls inne.",
    empty: "Ingen deposition ännu. När en gäst bokar ett boende med deposition på bokningssidan dyker reservationen upp här.",
    reservesOn: (date) => `reserveras ${date}`,
    releasesOn: (date) => `släpps ${date}`,
    retry: "Försök igen",
    reserveNow: "Reservera nu",
    cancel: "Ställ in",
    release: "Släpp",
    capture: "Dra",
    captured: (amount, reason) => `Draget ${amount}${reason ? `: ${reason}` : ""}`,
    amount: (unit) => `Belopp (${unit})`,
    reason: "Motivering (sparas)",
    reasonPlaceholder: "T.ex. krossat fönster i sovrummet",
    captureFromCard: "Dra från kortet",
    captureNote: "Resten av reservationen släpps. Dragningen kan inte ångras här.",
  },

  protection: {
    title: "Skadeskydd vid direktbokning",
    aria: "Skadeskydd",
    none: "Inget",
    fee: "Skadeavgift",
    deposit: "Deposition",
    feeAria: (currency) => `Skadeavgift i ${currency}`,
    depositAria: (currency) => `Deposition i ${currency}`,
    reserve: "Reservera",
    daysBeforeThenRelease: "dagar före incheckning, släpp",
    daysAfter: "dagar efter utcheckning",
    daysBeforeAria: "Dagar före incheckning",
    daysAfterAria: "Dagar efter utcheckning",
    feeLabel: "Skadeavgift:",
    feeText: "ett fast belopp som en egen rad i priset. Gästen betalar det tillsammans med vistelsen, och det återbetalas inte.",
    depositLabel: "Deposition:",
    depositText:
      "gästens kort sparas vid bokningen, och beloppet reserveras på kortet några dagar före incheckning. Det dras inte om du inte själv drar det med en motivering, och reservationen släpps automatiskt efter utcheckning. Kortreservationer gäller normalt bara i omkring 7 dagar, så långa vistelser får en ny reservation under tiden.",
    amountsVat: (included) => `Beloppen är ${included ? "inklusive" : "exklusive"} moms, precis som dina övriga priser.`,
    stripeMissing: "Stripe är inte anslutet ännu. Deposition och skadeavgift tas först när kortbetalning är inställd under Betalningsinställningar.",
  },

  cancellation: {
    title: "Avbokningsregel för direktbokningar",
    aria: "Avbokningsregel",
    howTitle: "Så används regeln",
    how: [
      "Gästen ser regeln på bokningssidan och betalningssidan före betalning.",
      "Regeln som gällde när gästen betalade sparas på betalningen. Ändrar du regeln senare gäller den bara nya bokningar.",
      "När du avbokar en direktbokning räknas återbetalningen ut enligt regeln. Du kan välja att återbetala ett annat belopp.",
      "Bokningar från Airbnb, Booking.com och andra kanaler följer kanalens egna regler.",
    ],
  },

  contract: {
    title: "Hyresavtal med signering",
    comingSoon: "Kommer snart",
    text: "Utskick och signering av hyresavtal är inte klart ännu. Avbokningsregeln och eventuell deposition visas redan nu för gästen före betalning.",
  },
};

const da: AgreementsText = {
  title: "Aftaler og depositum",
  tabs: { deposit: "Skadesdækning", cancel: "Afbestilling", contract: "Lejeaftaler" },
  error: "Noget gik galt. Prøv igen.",
  loading: "Henter …",
  saved: "Gemt",
  save: "Gem",
  saving: "Gemmer …",
  inherit: "Følger standard",
  defaultAll: "Standard for alle ejendomme",
  perProperty: "Pr. ejendom",
  currencyWord: { kr: "kroner", eur: "euro" },

  holdStatus: {
    scheduled: "Planlagt",
    held: "Reserveret på kortet",
    released: "Frigivet",
    captured: "Trukket",
    failed: "Mislykkedes",
    cancelled: "Aflyst",
  },

  holds: {
    title: "Depositum på bookinger",
    demo: "Demotilstand: reservationer på kort simuleres. Der holdes ingen penge tilbage.",
    empty: "Intet depositum endnu. Når en gæst booker en ejendom med depositum på bookingsiden, dukker reservationen op her.",
    reservesOn: (date) => `reserveres ${date}`,
    releasesOn: (date) => `frigives ${date}`,
    retry: "Prøv igen",
    reserveNow: "Reservér nu",
    cancel: "Aflys",
    release: "Frigiv",
    capture: "Træk",
    captured: (amount, reason) => `Trukket ${amount}${reason ? `: ${reason}` : ""}`,
    amount: (unit) => `Beløb (${unit})`,
    reason: "Begrundelse (gemmes)",
    reasonPlaceholder: "F.eks. knust vindue i soveværelset",
    captureFromCard: "Træk fra kortet",
    captureNote: "Resten af reservationen frigives. Trækket kan ikke fortrydes her.",
  },

  protection: {
    title: "Skadesdækning ved direkte booking",
    aria: "Skadesdækning",
    none: "Ingen",
    fee: "Skadesgebyr",
    deposit: "Depositum",
    feeAria: (currency) => `Skadesgebyr i ${currency}`,
    depositAria: (currency) => `Depositum i ${currency}`,
    reserve: "Reservér",
    daysBeforeThenRelease: "dage før indtjekning, frigiv",
    daysAfter: "dage efter udtjekning",
    daysBeforeAria: "Dage før indtjekning",
    daysAfterAria: "Dage efter udtjekning",
    feeLabel: "Skadesgebyr:",
    feeText: "et fast beløb som en særskilt linje i prisen. Gæsten betaler det sammen med opholdet, og det refunderes ikke.",
    depositLabel: "Depositum:",
    depositText:
      "gæstens kort gemmes ved bookingen, og beløbet reserveres på kortet nogle dage før indtjekning. Det trækkes ikke, medmindre du selv trækker det med en begrundelse, og reservationen frigives automatisk efter udtjekning. Kortreservationer varer normalt kun omkring 7 dage, så lange ophold får en ny reservation undervejs.",
    amountsVat: (included) => `Beløbene er ${included ? "inklusive" : "eksklusive"} moms ligesom dine øvrige priser.`,
    stripeMissing: "Stripe er ikke tilsluttet endnu. Depositum og skadesgebyr opkræves først, når kortbetaling er sat op under Betalingsopsætning.",
  },

  cancellation: {
    title: "Afbestillingsregel for direkte bookinger",
    aria: "Afbestillingsregel",
    howTitle: "Sådan bruges reglen",
    how: [
      "Gæsten ser reglen på bookingsiden og betalingssiden før betaling.",
      "Den regel, der gjaldt, da gæsten betalte, gemmes på betalingen. Ændrer du reglen senere, gælder den kun nye bookinger.",
      "Når du afbestiller en direkte booking, beregnes refusionen ud fra reglen. Du kan vælge at refundere et andet beløb.",
      "Bookinger fra Airbnb, Booking.com og andre kanaler følger kanalens egne regler.",
    ],
  },

  contract: {
    title: "Lejeaftale med underskrift",
    comingSoon: "Kommer snart",
    text: "Udsendelse og underskrift af lejeaftaler er ikke klar endnu. Afbestillingsreglen og et eventuelt depositum vises allerede nu for gæsten før betaling.",
  },
};

const fi: AgreementsText = {
  title: "Sopimukset ja vakuusmaksu",
  tabs: { deposit: "Vahinkoturva", cancel: "Peruutus", contract: "Vuokrasopimukset" },
  error: "Jokin meni vikaan. Yritä uudelleen.",
  loading: "Haetaan …",
  saved: "Tallennettu",
  save: "Tallenna",
  saving: "Tallennetaan …",
  inherit: "Oletuksen mukaan",
  defaultAll: "Oletus kaikille kohteille",
  perProperty: "Kohteittain",
  currencyWord: { kr: "kruunuina", eur: "euroina" },

  holdStatus: {
    scheduled: "Ajastettu",
    held: "Varattu kortilta",
    released: "Vapautettu",
    captured: "Veloitettu",
    failed: "Epäonnistui",
    cancelled: "Peruttu",
  },

  holds: {
    title: "Varausten vakuusmaksut",
    demo: "Demotila: korttivaraukset simuloidaan. Rahaa ei pidätetä.",
    empty: "Ei vakuusmaksuja vielä. Kun vieras varaa varaussivulta kohteen, jossa on vakuusmaksu, katevaraus näkyy täällä.",
    reservesOn: (date) => `varataan ${date}`,
    releasesOn: (date) => `vapautetaan ${date}`,
    retry: "Yritä uudelleen",
    reserveNow: "Varaa nyt",
    cancel: "Peru",
    release: "Vapauta",
    capture: "Veloita",
    captured: (amount, reason) => `Veloitettu ${amount}${reason ? `: ${reason}` : ""}`,
    amount: (unit) => `Summa (${unit})`,
    reason: "Perustelu (tallennetaan)",
    reasonPlaceholder: "Esim. makuuhuoneen ikkuna rikki",
    captureFromCard: "Veloita kortilta",
    captureNote: "Loput katevarauksesta vapautetaan. Veloitusta ei voi perua täällä.",
  },

  protection: {
    title: "Vahinkoturva suoravarauksissa",
    aria: "Vahinkoturva",
    none: "Ei mitään",
    fee: "Vahinkomaksu",
    deposit: "Vakuusmaksu",
    feeAria: (currency) => `Vahinkomaksu ${currency}`,
    depositAria: (currency) => `Vakuusmaksu ${currency}`,
    reserve: "Varaa",
    daysBeforeThenRelease: "päivää ennen sisäänkirjautumista, vapauta",
    daysAfter: "päivää uloskirjautumisen jälkeen",
    daysBeforeAria: "Päivää ennen sisäänkirjautumista",
    daysAfterAria: "Päivää uloskirjautumisen jälkeen",
    feeLabel: "Vahinkomaksu:",
    feeText: "kiinteä summa omana rivinään hinnassa. Vieras maksaa sen majoituksen yhteydessä, eikä sitä hyvitetä.",
    depositLabel: "Vakuusmaksu:",
    depositText:
      "vieraan kortti tallennetaan varauksen yhteydessä, ja summa varataan kortilta muutama päivä ennen sisäänkirjautumista. Sitä ei veloiteta, ellet itse veloita sitä perustelun kanssa, ja katevaraus vapautetaan automaattisesti uloskirjautumisen jälkeen. Katevaraukset ovat yleensä voimassa vain noin 7 päivää, joten pitkissä majoituksissa tehdään uusi varaus kesken oleskelun.",
    amountsVat: (included) => `Summat ${included ? "sisältävät ALV:n" : "ovat ilman ALV:tä"}, kuten muutkin hintasi.`,
    stripeMissing: "Stripeä ei ole vielä yhdistetty. Vakuusmaksu ja vahinkomaksu peritään vasta, kun korttimaksu on otettu käyttöön Maksuasetuksissa.",
  },

  cancellation: {
    title: "Suoravarausten peruutusehto",
    aria: "Peruutusehto",
    howTitle: "Näin ehtoa käytetään",
    how: [
      "Vieras näkee ehdon varaussivulla ja maksusivulla ennen maksua.",
      "Maksuhetkellä voimassa ollut ehto tallennetaan maksulle. Jos muutat ehtoa myöhemmin, se koskee vain uusia varauksia.",
      "Kun perut suoravarauksen, hyvitys lasketaan ehdon mukaan. Voit myös hyvittää muun summan.",
      "Airbnb:n, Booking.comin ja muiden kanavien varaukset noudattavat kanavan omia ehtoja.",
    ],
  },

  contract: {
    title: "Vuokrasopimus allekirjoituksella",
    comingSoon: "Tulossa pian",
    text: "Vuokrasopimuksen lähetys ja allekirjoitus eivät ole vielä valmiita. Peruutusehto ja mahdollinen vakuusmaksu näytetään vieraalle ennen maksua jo nyt.",
  },
};

const en: AgreementsText = {
  title: "Agreements and deposits",
  tabs: { deposit: "Damage cover", cancel: "Cancellation", contract: "Rental agreements" },
  error: "Something went wrong. Please try again.",
  loading: "Loading …",
  saved: "Saved",
  save: "Save",
  saving: "Saving …",
  inherit: "Follows default",
  defaultAll: "Default for all properties",
  perProperty: "Per property",
  currencyWord: { kr: "kroner", eur: "euros" },

  holdStatus: {
    scheduled: "Scheduled",
    held: "Held on card",
    released: "Released",
    captured: "Charged",
    failed: "Failed",
    cancelled: "Cancelled",
  },

  holds: {
    title: "Deposits on bookings",
    demo: "Demo mode: card holds are simulated. No money is held.",
    empty: "No deposits yet. When a guest books a property with a deposit on the booking page, the hold appears here.",
    reservesOn: (date) => `held from ${date}`,
    releasesOn: (date) => `released ${date}`,
    retry: "Try again",
    reserveNow: "Place hold now",
    cancel: "Cancel",
    release: "Release",
    capture: "Charge",
    captured: (amount, reason) => `Charged ${amount}${reason ? `: ${reason}` : ""}`,
    amount: (unit) => `Amount (${unit})`,
    reason: "Reason (saved)",
    reasonPlaceholder: "E.g. broken bedroom window",
    captureFromCard: "Charge the card",
    captureNote: "The rest of the hold is released. The charge cannot be undone here.",
  },

  protection: {
    title: "Damage cover on direct bookings",
    aria: "Damage cover",
    none: "None",
    fee: "Damage fee",
    deposit: "Deposit",
    feeAria: (currency) => `Damage fee in ${currency}`,
    depositAria: (currency) => `Deposit in ${currency}`,
    reserve: "Place the hold",
    daysBeforeThenRelease: "days before check-in, release it",
    daysAfter: "days after check-out",
    daysBeforeAria: "Days before check-in",
    daysAfterAria: "Days after check-out",
    feeLabel: "Damage fee:",
    feeText: "a fixed amount shown as its own line in the price. The guest pays it together with the stay, and it is not refunded.",
    depositLabel: "Deposit:",
    depositText:
      "the guest's card is saved at booking, and the amount is held on the card a few days before check-in. It is not charged unless you charge it with a reason, and the hold is released automatically after check-out. Card holds normally last only around 7 days, so long stays get a new hold along the way.",
    amountsVat: (included) => `The amounts ${included ? "include" : "exclude"} VAT, like your other prices.`,
    stripeMissing: "Stripe is not connected yet. Deposits and damage fees are only taken once card payments are set up under Payment setup.",
  },

  cancellation: {
    title: "Cancellation policy for direct bookings",
    aria: "Cancellation policy",
    howTitle: "How the policy is used",
    how: [
      "The guest sees the policy on the booking page and the payment page before paying.",
      "The policy that applied when the guest paid is saved on the payment. If you change the policy later, it only applies to new bookings.",
      "When you cancel a direct booking, the refund is calculated from the policy. You can choose to refund a different amount.",
      "Bookings from Airbnb, Booking.com and other channels follow the channel's own rules.",
    ],
  },

  contract: {
    title: "Rental agreement with signing",
    comingSoon: "Coming soon",
    text: "Sending and signing rental agreements is not ready yet. The cancellation policy and any deposit are already shown to the guest before payment.",
  },
};

export const agreementsText: Record<Locale, AgreementsText> = { nb, sv, da, fi, en };
