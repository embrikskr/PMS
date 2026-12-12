/**
 * Tekster for det gjesten ser av betalingen: betalingssiden, kvitteringssiden og kvitteringen på
 * e-post. Språk fra src/lib/guest-lang.ts (nb, en, de, sv, da, fi).
 */
import type { GuestLang } from "@/lib/guest-lang";

/** Samme som GUEST_LANG_LOCALE. Kopiert hit så klientkomponenter slipper å laste guest-lang (som bruker next/headers). */
const LOCALE: Record<GuestLang, string> = { nb: "nb-NO", en: "en-GB", de: "de-DE", sv: "sv-SE", da: "da-DK", fi: "fi-FI" };

export interface PayStrings {
  securePayment: string;
  poweredBy: (product: string) => string;
  processedBy: string;
  hi: (name: string) => string;
  completeBooking: string;
  reservedBy: (host: string) => string;
  priceDetails: string;
  total: string;
  perNight: string;
  nights: (n: number) => string;
  guests: (n: number) => string;
  checkIn: string;
  checkOut: string;
  cleaning: string;
  lodgingTax: (municipality: string) => string;
  vatOf: (label: string, rate: string, net: string) => string;
  noVat: string;
  lodgingTaxInfo: (municipality: string, rate: string) => string;
  payWithCard: string;
  notSetUp: string;
  somethingWrong: string;
  cancelledTryAgain: string;
  linkExpired: string;
  paymentCancelled: string;
  contactHost: (host: string, email: string | null) => string;
  demoNote: string;
  receiptAfter: string;
  pricesIn: (currency: string) => string;
  cancellationTitle: string;
  damageFeeLine: string;
  damageFeeInfo: string;
  depositLine: string;
  depositInfo: (amount: string, daysBefore: number, daysAfter: number) => string;
  thanksPaid: (name: string) => string;
  received: (amount: string) => string;
  withCard: string;
  receiptNumber: (n: string) => string;
  receiptEmailed: (email: string) => string;
  waitingTitle: string;
  waitingText: string;
  notCompletedTitle: string;
  nothingCharged: string;
  tryAgain: string;
  seller: string;
  orgNo: string;
  refunded: (amount: string) => string;
  emailSubject: (property: string) => string;
  emailTitle: string;
  emailIntro: (name: string, amount: string, host: string) => string;
  emailStay: string;
  emailReceiptLink: string;
  emailQuestions: (host: string, email: string | null) => string;
  metaPay: (property: string) => string;
  metaReceipt: string;
  demoCard: string;
  demoExplain: string;
  demoCancel: string;
  demoPay: string;
  demoApprove: string;
  metaDemo: string;
}

const nb: PayStrings = {
  securePayment: "Sikker betaling",
  poweredBy: (p) => `Levert av ${p}`,
  processedBy: "Betalingen behandles av Stripe. Kortnummeret lagres ikke hos utleier.",
  hi: (n) => `Hei ${n},`,
  completeBooking: "Fullfør bookingen din",
  reservedBy: (h) => `${h} har reservert oppholdet for deg. Betal for å bekrefte.`,
  priceDetails: "Prisdetaljer",
  total: "Totalt",
  perNight: "per natt",
  nights: (n) => `${n} ${n === 1 ? "natt" : "netter"}`,
  guests: (n) => `${n} ${n === 1 ? "gjest" : "gjester"}`,
  checkIn: "Innsjekk",
  checkOut: "Utsjekk",
  cleaning: "Sluttrengjøring",
  lodgingTax: (m) => `Besøksbidrag ${m}`,
  vatOf: (l, r, net) => `Herav ${l.toLowerCase()} ${r} av ${net}`,
  noVat: "Utleier er ikke mva-registrert. Ingen mva beregnet.",
  lodgingTaxInfo: (m, r) => `Besøksbidraget går til ${m} kommune og er ${r} av overnattingsprisen ekskl. mva.`,
  payWithCard: "Betal med kort",
  notSetUp: "Verten har ikke satt opp kortbetaling ennå. Kontakt verten.",
  somethingWrong: "Noe gikk galt. Prøv igjen.",
  cancelledTryAgain: "Betalingen ble avbrutt. Du kan prøve igjen.",
  linkExpired: "Betalingslenken har utløpt.",
  paymentCancelled: "Betalingen er avbrutt.",
  contactHost: (h, e) => `Ta kontakt med ${h}${e ? ` på ${e}` : ""} for en ny lenke.`,
  demoNote: "Demomodus: ingen ekte penger trekkes.",
  receiptAfter: "Kvittering på e-post rett etter betaling",
  pricesIn: (c) => `Priser i ${c}, inkludert alle avgifter`,
  cancellationTitle: "Avbestilling",
  damageFeeLine: "Skadegebyr",
  damageFeeInfo: "Skadegebyret dekker mindre uhell under oppholdet og refunderes ikke.",
  depositLine: "Depositum (reserveres på kortet)",
  depositInfo: (a, b, c) => `Depositum på ${a} reserveres på kortet ${b} ${b === 1 ? "dag" : "dager"} før innsjekk. Beløpet trekkes ikke, og reservasjonen oppheves ${c} ${c === 1 ? "dag" : "dager"} etter utsjekk hvis alt er i orden.`,
  thanksPaid: (n) => `Takk, ${n}! Oppholdet er betalt.`,
  received: (a) => `Vi har mottatt ${a}`,
  withCard: " med kort",
  receiptNumber: (n) => `Kvitteringsnummer ${n}`,
  receiptEmailed: (e) => `Kvitteringen er sendt til ${e}.`,
  waitingTitle: "Venter på bekreftelse",
  waitingText: "Dette tar vanligvis noen sekunder. Siden oppdateres av seg selv.",
  notCompletedTitle: "Betalingen ble ikke fullført",
  nothingCharged: "Ingen penger er trukket.",
  tryAgain: "Prøv igjen",
  seller: "Selger",
  orgNo: "org.nr.",
  refunded: (a) => `${a} er refundert.`,
  emailSubject: (p) => `Kvittering for betaling: ${p}`,
  emailTitle: "Kvittering",
  emailIntro: (n, a, h) => `Hei ${n}! Vi bekrefter at ${h} har mottatt betalingen din på ${a}.`,
  emailStay: "Opphold",
  emailReceiptLink: "Se kvitteringen",
  emailQuestions: (h, e) => `Spørsmål om betalingen? Ta kontakt med ${h}${e ? ` på ${e}` : ""}.`,
  metaPay: (p) => `Betal for ${p}`,
  metaReceipt: "Kvittering",
  demoCard: "Kortbetaling",
  demoExplain: "Dette er en simulert betaling fordi ingen Stripe-nøkler er satt. Ingen penger trekkes.",
  demoCancel: "Avbryt",
  demoPay: "Betal",
  demoApprove: "Godkjenn",
  metaDemo: "Demobetaling",
};

const en: PayStrings = {
  securePayment: "Secure payment",
  poweredBy: (p) => `Powered by ${p}`,
  processedBy: "Payment is processed by Stripe. Your card number is not stored by the host.",
  hi: (n) => `Hi ${n},`,
  completeBooking: "Complete your booking",
  reservedBy: (h) => `${h} has reserved the stay for you. Pay to confirm.`,
  priceDetails: "Price details",
  total: "Total",
  perNight: "per night",
  nights: (n) => `${n} ${n === 1 ? "night" : "nights"}`,
  guests: (n) => `${n} ${n === 1 ? "guest" : "guests"}`,
  checkIn: "Check-in",
  checkOut: "Check-out",
  cleaning: "Final cleaning",
  lodgingTax: (m) => `Visitor tax ${m}`,
  vatOf: (_l, r, net) => `Of which VAT ${r} of ${net}`,
  noVat: "The host is not VAT registered. No VAT is charged.",
  lodgingTaxInfo: (m, r) => `The visitor tax goes to the municipality of ${m} and is ${r} of the accommodation price excl. VAT.`,
  payWithCard: "Pay by card",
  notSetUp: "The host has not set up card payments yet. Please contact the host.",
  somethingWrong: "Something went wrong. Please try again.",
  cancelledTryAgain: "The payment was cancelled. You can try again.",
  linkExpired: "This payment link has expired.",
  paymentCancelled: "This payment has been cancelled.",
  contactHost: (h, e) => `Contact ${h}${e ? ` at ${e}` : ""} for a new link.`,
  demoNote: "Demo mode: no real money is charged.",
  receiptAfter: "Receipt by email right after payment",
  pricesIn: (c) => `Prices in ${c}, including all taxes and fees`,
  cancellationTitle: "Cancellation",
  damageFeeLine: "Damage waiver fee",
  damageFeeInfo: "The damage waiver fee covers minor accidents during your stay and is non-refundable.",
  depositLine: "Deposit (held on your card)",
  depositInfo: (a, b, c) => `A deposit of ${a} is held on your card ${b} ${b === 1 ? "day" : "days"} before check-in. It is not charged, and the hold is released ${c} ${c === 1 ? "day" : "days"} after check-out if everything is in order.`,
  thanksPaid: (n) => `Thank you, ${n}! Your stay is paid.`,
  received: (a) => `We have received ${a}`,
  withCard: " by card",
  receiptNumber: (n) => `Receipt number ${n}`,
  receiptEmailed: (e) => `The receipt has been sent to ${e}.`,
  waitingTitle: "Waiting for confirmation",
  waitingText: "This usually takes a few seconds. The page updates automatically.",
  notCompletedTitle: "The payment was not completed",
  nothingCharged: "No money has been charged.",
  tryAgain: "Try again",
  seller: "Seller",
  orgNo: "org. no.",
  refunded: (a) => `${a} has been refunded.`,
  emailSubject: (p) => `Payment receipt: ${p}`,
  emailTitle: "Receipt",
  emailIntro: (n, a, h) => `Hi ${n}! We confirm that ${h} has received your payment of ${a}.`,
  emailStay: "Stay",
  emailReceiptLink: "View the receipt",
  emailQuestions: (h, e) => `Questions about the payment? Contact ${h}${e ? ` at ${e}` : ""}.`,
  metaPay: (p) => `Pay for ${p}`,
  metaReceipt: "Receipt",
  demoCard: "Card payment",
  demoExplain: "This is a simulated payment because no Stripe keys are set. No money is charged.",
  demoCancel: "Cancel",
  demoPay: "Pay",
  demoApprove: "Approve",
  metaDemo: "Demo payment",
};

const de: PayStrings = {
  securePayment: "Sichere Zahlung",
  poweredBy: (p) => `Bereitgestellt von ${p}`,
  processedBy: "Die Zahlung wird von Stripe abgewickelt. Ihre Kartennummer wird nicht beim Gastgeber gespeichert.",
  hi: (n) => `Hallo ${n},`,
  completeBooking: "Schließen Sie Ihre Buchung ab",
  reservedBy: (h) => `${h} hat den Aufenthalt für Sie reserviert. Bezahlen Sie, um zu bestätigen.`,
  priceDetails: "Preisdetails",
  total: "Gesamt",
  perNight: "pro Nacht",
  nights: (n) => `${n} ${n === 1 ? "Nacht" : "Nächte"}`,
  guests: (n) => `${n} ${n === 1 ? "Gast" : "Gäste"}`,
  checkIn: "Anreise",
  checkOut: "Abreise",
  cleaning: "Endreinigung",
  lodgingTax: (m) => `Besucherabgabe ${m}`,
  vatOf: (_l, r, net) => `Davon MwSt. ${r} von ${net}`,
  noVat: "Der Gastgeber ist nicht umsatzsteuerpflichtig. Es wird keine MwSt. berechnet.",
  lodgingTaxInfo: (m, r) => `Die Besucherabgabe geht an die Gemeinde ${m} und beträgt ${r} des Übernachtungspreises ohne MwSt.`,
  payWithCard: "Mit Karte bezahlen",
  notSetUp: "Der Gastgeber hat die Kartenzahlung noch nicht eingerichtet. Bitte wenden Sie sich an den Gastgeber.",
  somethingWrong: "Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.",
  cancelledTryAgain: "Die Zahlung wurde abgebrochen. Sie können es erneut versuchen.",
  linkExpired: "Der Zahlungslink ist abgelaufen.",
  paymentCancelled: "Die Zahlung wurde abgebrochen.",
  contactHost: (h, e) => `Wenden Sie sich an ${h}${e ? ` unter ${e}` : ""}, um einen neuen Link zu erhalten.`,
  demoNote: "Demomodus: Es wird kein echtes Geld abgebucht.",
  receiptAfter: "Quittung per E-Mail direkt nach der Zahlung",
  pricesIn: (c) => `Preise in ${c}, inklusive aller Steuern und Gebühren`,
  cancellationTitle: "Stornierung",
  damageFeeLine: "Schadensgebühr",
  damageFeeInfo: "Die Schadensgebühr deckt kleinere Missgeschicke während des Aufenthalts ab und wird nicht erstattet.",
  depositLine: "Kaution (auf der Karte reserviert)",
  depositInfo: (a, b, c) => `Eine Kaution von ${a} wird ${b} ${b === 1 ? "Tag" : "Tage"} vor der Anreise auf Ihrer Karte reserviert. Der Betrag wird nicht abgebucht, und die Reservierung wird ${c} ${c === 1 ? "Tag" : "Tage"} nach der Abreise aufgehoben, wenn alles in Ordnung ist.`,
  thanksPaid: (n) => `Danke, ${n}! Der Aufenthalt ist bezahlt.`,
  received: (a) => `Wir haben ${a} erhalten`,
  withCard: " per Karte",
  receiptNumber: (n) => `Quittungsnummer ${n}`,
  receiptEmailed: (e) => `Die Quittung wurde an ${e} gesendet.`,
  waitingTitle: "Warten auf Bestätigung",
  waitingText: "Das dauert normalerweise einige Sekunden. Die Seite aktualisiert sich von selbst.",
  notCompletedTitle: "Die Zahlung wurde nicht abgeschlossen",
  nothingCharged: "Es wurde kein Geld abgebucht.",
  tryAgain: "Erneut versuchen",
  seller: "Verkäufer",
  orgNo: "Org.-Nr.",
  refunded: (a) => `${a} wurden erstattet.`,
  emailSubject: (p) => `Zahlungsquittung: ${p}`,
  emailTitle: "Quittung",
  emailIntro: (n, a, h) => `Hallo ${n}! Wir bestätigen, dass ${h} Ihre Zahlung über ${a} erhalten hat.`,
  emailStay: "Aufenthalt",
  emailReceiptLink: "Quittung ansehen",
  emailQuestions: (h, e) => `Fragen zur Zahlung? Wenden Sie sich an ${h}${e ? ` unter ${e}` : ""}.`,
  metaPay: (p) => `Bezahlen für ${p}`,
  metaReceipt: "Quittung",
  demoCard: "Kartenzahlung",
  demoExplain: "Dies ist eine simulierte Zahlung, da keine Stripe-Schlüssel hinterlegt sind. Es wird kein Geld abgebucht.",
  demoCancel: "Abbrechen",
  demoPay: "Bezahlen",
  demoApprove: "Bestätigen",
  metaDemo: "Demozahlung",
};

const sv: PayStrings = {
  securePayment: "Säker betalning",
  poweredBy: (p) => `Levereras av ${p}`,
  processedBy: "Betalningen hanteras av Stripe. Kortnumret sparas inte hos uthyraren.",
  hi: (n) => `Hej ${n},`,
  completeBooking: "Slutför din bokning",
  reservedBy: (h) => `${h} har reserverat vistelsen åt dig. Betala för att bekräfta.`,
  priceDetails: "Prisdetaljer",
  total: "Totalt",
  perNight: "per natt",
  nights: (n) => `${n} ${n === 1 ? "natt" : "nätter"}`,
  guests: (n) => `${n} ${n === 1 ? "gäst" : "gäster"}`,
  checkIn: "Incheckning",
  checkOut: "Utcheckning",
  cleaning: "Slutstädning",
  lodgingTax: (m) => `Besöksavgift ${m}`,
  vatOf: (_l, r, net) => `Varav moms ${r} av ${net}`,
  noVat: "Uthyraren är inte momsregistrerad. Ingen moms beräknas.",
  lodgingTaxInfo: (m, r) => `Besöksavgiften går till ${m} kommun och är ${r} av boendepriset exkl. moms.`,
  payWithCard: "Betala med kort",
  notSetUp: "Uthyraren har inte ställt in kortbetalning ännu. Kontakta uthyraren.",
  somethingWrong: "Något gick fel. Försök igen.",
  cancelledTryAgain: "Betalningen avbröts. Du kan försöka igen.",
  linkExpired: "Betalningslänken har gått ut.",
  paymentCancelled: "Betalningen är avbruten.",
  contactHost: (h, e) => `Kontakta ${h}${e ? ` på ${e}` : ""} för en ny länk.`,
  demoNote: "Demoläge: inga riktiga pengar dras.",
  receiptAfter: "Kvitto via e-post direkt efter betalning",
  pricesIn: (c) => `Priser i ${c}, inklusive alla avgifter`,
  cancellationTitle: "Avbokning",
  damageFeeLine: "Skadeavgift",
  damageFeeInfo: "Skadeavgiften täcker mindre olyckor under vistelsen och återbetalas inte.",
  depositLine: "Deposition (reserveras på kortet)",
  depositInfo: (a, b, c) => `En deposition på ${a} reserveras på kortet ${b} ${b === 1 ? "dag" : "dagar"} före incheckning. Beloppet dras inte, och reservationen hävs ${c} ${c === 1 ? "dag" : "dagar"} efter utcheckning om allt är i ordning.`,
  thanksPaid: (n) => `Tack, ${n}! Vistelsen är betald.`,
  received: (a) => `Vi har tagit emot ${a}`,
  withCard: " med kort",
  receiptNumber: (n) => `Kvittonummer ${n}`,
  receiptEmailed: (e) => `Kvittot har skickats till ${e}.`,
  waitingTitle: "Väntar på bekräftelse",
  waitingText: "Det tar vanligtvis några sekunder. Sidan uppdateras av sig själv.",
  notCompletedTitle: "Betalningen slutfördes inte",
  nothingCharged: "Inga pengar har dragits.",
  tryAgain: "Försök igen",
  seller: "Säljare",
  orgNo: "org.nr",
  refunded: (a) => `${a} har återbetalats.`,
  emailSubject: (p) => `Kvitto på betalning: ${p}`,
  emailTitle: "Kvitto",
  emailIntro: (n, a, h) => `Hej ${n}! Vi bekräftar att ${h} har tagit emot din betalning på ${a}.`,
  emailStay: "Vistelse",
  emailReceiptLink: "Visa kvittot",
  emailQuestions: (h, e) => `Frågor om betalningen? Kontakta ${h}${e ? ` på ${e}` : ""}.`,
  metaPay: (p) => `Betala för ${p}`,
  metaReceipt: "Kvitto",
  demoCard: "Kortbetalning",
  demoExplain: "Det här är en simulerad betalning eftersom inga Stripe-nycklar är inlagda. Inga pengar dras.",
  demoCancel: "Avbryt",
  demoPay: "Betala",
  demoApprove: "Godkänn",
  metaDemo: "Demobetalning",
};

const da: PayStrings = {
  securePayment: "Sikker betaling",
  poweredBy: (p) => `Leveret af ${p}`,
  processedBy: "Betalingen behandles af Stripe. Kortnummeret gemmes ikke hos udlejeren.",
  hi: (n) => `Hej ${n},`,
  completeBooking: "Gennemfør din booking",
  reservedBy: (h) => `${h} har reserveret opholdet til dig. Betal for at bekræfte.`,
  priceDetails: "Prisdetaljer",
  total: "I alt",
  perNight: "pr. nat",
  nights: (n) => `${n} ${n === 1 ? "nat" : "nætter"}`,
  guests: (n) => `${n} ${n === 1 ? "gæst" : "gæster"}`,
  checkIn: "Indtjekning",
  checkOut: "Udtjekning",
  cleaning: "Slutrengøring",
  lodgingTax: (m) => `Besøgsbidrag ${m}`,
  vatOf: (_l, r, net) => `Heraf moms ${r} af ${net}`,
  noVat: "Udlejeren er ikke momsregistreret. Ingen moms beregnet.",
  lodgingTaxInfo: (m, r) => `Besøgsbidraget går til ${m} kommune og er ${r} af overnatningsprisen ekskl. moms.`,
  payWithCard: "Betal med kort",
  notSetUp: "Udlejeren har ikke sat kortbetaling op endnu. Kontakt udlejeren.",
  somethingWrong: "Noget gik galt. Prøv igen.",
  cancelledTryAgain: "Betalingen blev afbrudt. Du kan prøve igen.",
  linkExpired: "Betalingslinket er udløbet.",
  paymentCancelled: "Betalingen er afbrudt.",
  contactHost: (h, e) => `Kontakt ${h}${e ? ` på ${e}` : ""} for et nyt link.`,
  demoNote: "Demotilstand: der trækkes ingen rigtige penge.",
  receiptAfter: "Kvittering på e-mail lige efter betaling",
  pricesIn: (c) => `Priser i ${c}, inklusive alle afgifter`,
  cancellationTitle: "Afbestilling",
  damageFeeLine: "Skadesgebyr",
  damageFeeInfo: "Skadesgebyret dækker mindre uheld under opholdet og refunderes ikke.",
  depositLine: "Depositum (reserveres på kortet)",
  depositInfo: (a, b, c) => `Et depositum på ${a} reserveres på kortet ${b} ${b === 1 ? "dag" : "dage"} før indtjekning. Beløbet trækkes ikke, og reservationen ophæves ${c} ${c === 1 ? "dag" : "dage"} efter udtjekning, hvis alt er i orden.`,
  thanksPaid: (n) => `Tak, ${n}! Opholdet er betalt.`,
  received: (a) => `Vi har modtaget ${a}`,
  withCard: " med kort",
  receiptNumber: (n) => `Kvitteringsnummer ${n}`,
  receiptEmailed: (e) => `Kvitteringen er sendt til ${e}.`,
  waitingTitle: "Venter på bekræftelse",
  waitingText: "Det tager normalt nogle sekunder. Siden opdateres af sig selv.",
  notCompletedTitle: "Betalingen blev ikke gennemført",
  nothingCharged: "Der er ikke trukket penge.",
  tryAgain: "Prøv igen",
  seller: "Sælger",
  orgNo: "CVR/org.nr.",
  refunded: (a) => `${a} er refunderet.`,
  emailSubject: (p) => `Kvittering for betaling: ${p}`,
  emailTitle: "Kvittering",
  emailIntro: (n, a, h) => `Hej ${n}! Vi bekræfter, at ${h} har modtaget din betaling på ${a}.`,
  emailStay: "Ophold",
  emailReceiptLink: "Se kvitteringen",
  emailQuestions: (h, e) => `Spørgsmål om betalingen? Kontakt ${h}${e ? ` på ${e}` : ""}.`,
  metaPay: (p) => `Betal for ${p}`,
  metaReceipt: "Kvittering",
  demoCard: "Kortbetaling",
  demoExplain: "Dette er en simuleret betaling, fordi der ikke er lagt Stripe-nøgler ind. Der trækkes ingen penge.",
  demoCancel: "Annuller",
  demoPay: "Betal",
  demoApprove: "Godkend",
  metaDemo: "Demobetaling",
};

const fi: PayStrings = {
  securePayment: "Turvallinen maksu",
  poweredBy: (p) => `Palvelun tarjoaa ${p}`,
  processedBy: "Maksun käsittelee Stripe. Korttinumeroasi ei tallenneta vuokranantajalle.",
  hi: (n) => `Hei ${n},`,
  completeBooking: "Viimeistele varauksesi",
  reservedBy: (h) => `${h} on varannut majoituksen sinulle. Vahvista maksamalla.`,
  priceDetails: "Hintatiedot",
  total: "Yhteensä",
  perNight: "per yö",
  nights: (n) => `${n} ${n === 1 ? "yö" : "yötä"}`,
  guests: (n) => `${n} ${n === 1 ? "vieras" : "vierasta"}`,
  checkIn: "Sisäänkirjautuminen",
  checkOut: "Uloskirjautuminen",
  cleaning: "Loppusiivous",
  lodgingTax: (m) => `Vierailijamaksu ${m}`,
  vatOf: (_l, r, net) => `Josta ALV ${r} summasta ${net}`,
  noVat: "Vuokranantaja ei ole arvonlisäverovelvollinen. ALV:tä ei peritä.",
  lodgingTaxInfo: (m, r) => `Vierailijamaksu menee kunnalle ${m} ja on ${r} majoitushinnasta ilman ALV:tä.`,
  payWithCard: "Maksa kortilla",
  notSetUp: "Vuokranantaja ei ole vielä ottanut korttimaksua käyttöön. Ota yhteyttä vuokranantajaan.",
  somethingWrong: "Jokin meni vikaan. Yritä uudelleen.",
  cancelledTryAgain: "Maksu keskeytettiin. Voit yrittää uudelleen.",
  linkExpired: "Maksulinkki on vanhentunut.",
  paymentCancelled: "Maksu on peruttu.",
  contactHost: (h, e) => `Pyydä uusi linkki: ${h}${e ? `, ${e}` : ""}.`,
  demoNote: "Demotila: oikeaa rahaa ei veloiteta.",
  receiptAfter: "Kuitti sähköpostiin heti maksun jälkeen",
  pricesIn: (c) => `Hinnat valuutassa ${c}, sisältäen kaikki verot ja maksut`,
  cancellationTitle: "Peruutus",
  damageFeeLine: "Vahinkomaksu",
  damageFeeInfo: "Vahinkomaksu kattaa pienet vahingot oleskelun aikana, eikä sitä palauteta.",
  depositLine: "Vakuus (varataan kortilta)",
  depositInfo: (a, b, c) => `Vakuus ${a} varataan kortilta ${b} päivää ennen sisäänkirjautumista. Summaa ei veloiteta, ja varaus vapautetaan ${c} päivää uloskirjautumisen jälkeen, jos kaikki on kunnossa.`,
  thanksPaid: (n) => `Kiitos, ${n}! Majoitus on maksettu.`,
  received: (a) => `Olemme vastaanottaneet ${a}`,
  withCard: " kortilla",
  receiptNumber: (n) => `Kuitin numero ${n}`,
  receiptEmailed: (e) => `Kuitti on lähetetty osoitteeseen ${e}.`,
  waitingTitle: "Odotetaan vahvistusta",
  waitingText: "Tämä kestää yleensä muutaman sekunnin. Sivu päivittyy itsestään.",
  notCompletedTitle: "Maksua ei suoritettu loppuun",
  nothingCharged: "Rahaa ei ole veloitettu.",
  tryAgain: "Yritä uudelleen",
  seller: "Myyjä",
  orgNo: "Y-tunnus",
  refunded: (a) => `${a} on hyvitetty.`,
  emailSubject: (p) => `Maksukuitti: ${p}`,
  emailTitle: "Kuitti",
  emailIntro: (n, a, h) => `Hei ${n}! Vahvistamme, että ${h} on vastaanottanut maksusi ${a}.`,
  emailStay: "Majoitus",
  emailReceiptLink: "Näytä kuitti",
  emailQuestions: (h, e) => `Kysyttävää maksusta? Ota yhteyttä: ${h}${e ? `, ${e}` : ""}.`,
  metaPay: (p) => `Maksa: ${p}`,
  metaReceipt: "Kuitti",
  demoCard: "Korttimaksu",
  demoExplain: "Tämä on simuloitu maksu, koska Stripe-avaimia ei ole asetettu. Rahaa ei veloiteta.",
  demoCancel: "Peruuta",
  demoPay: "Maksa",
  demoApprove: "Hyväksy",
  metaDemo: "Demomaksu",
};

const ALL: Record<GuestLang, PayStrings> = { nb, en, de, sv, da, fi };

export function payT(lang: GuestLang | null | undefined): PayStrings {
  return ALL[lang ?? "nb"] ?? nb;
}

/** Beløp i øre, formatert etter gjestens språk og betalingens valuta. */
export function formatGuestMoney(minor: number, currency: string, lang: GuestLang | null | undefined, opts?: { decimals?: boolean }): string {
  const decimals = opts?.decimals ?? minor % 100 !== 0;
  return new Intl.NumberFormat(LOCALE[lang ?? "nb"], {
    style: "currency",
    currency,
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(minor / 100);
}

/** ISO-dag (YYYY-MM-DD) formatert etter gjestens språk. */
export function formatGuestDate(iso: string, lang: GuestLang | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "long", year: "numeric" }): string {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(LOCALE[lang ?? "nb"], { ...opts, timeZone: "UTC" });
}

export function formatGuestRate(rate: number, lang: GuestLang | null | undefined): string {
  return `${(rate * 100).toLocaleString(LOCALE[lang ?? "nb"], { maximumFractionDigits: 1 })} %`;
}

/** Stripe Checkout-språk for gjestens språk. */
export const STRIPE_LOCALE: Record<GuestLang, "nb" | "en" | "de" | "sv" | "da" | "fi"> = { nb: "nb", en: "en", de: "de", sv: "sv", da: "da", fi: "fi" };

/** Oversetter kjente prislinjer; andre linjer (vertens egne tillegg) vises som de er skrevet. */
export function lineLabel(line: { kind: string; description: string; quantity: number }, lang: GuestLang | null | undefined, lodgingMunicipality?: string | null): string {
  const t = payT(lang);
  if (line.kind === "damage_fee") return t.damageFeeLine;
  if (!lang || lang === "nb") return line.description;
  const nights = line.kind === "accommodation" ? line.description.trim().match(/^(\d+)\s+(natt|netter)$/i) : null;
  if (nights) return t.nights(Number(nights[1]));
  if (line.kind === "cleaning" && /rengjøring|vask/i.test(line.description)) return t.cleaning;
  if (line.kind === "lodging_tax" && lodgingMunicipality) return t.lodgingTax(lodgingMunicipality);
  return line.description;
}
