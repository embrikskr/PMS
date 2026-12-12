/**
 * Standard bookingvilkår som utleiere kan bruke på sin egen bookingside (norsk og engelsk).
 * Ren funksjon uten avhengigheter: bookingsiden sender inn vertens navn, avbestillingslinjer
 * (f.eks. fra describePolicy() i src/lib/payments/policies.ts) og husregler.
 * Teksten er en mal. Utleieren har selv ansvaret for vilkårene overfor gjesten.
 */

export type HostTermsLang = "nb" | "en";

export interface HostTermsInput {
  /** Utleierens navn (firma eller person), slik det skal stå i vilkårene. */
  hostName: string;
  lang?: HostTermsLang;
  /** Org.nr., hvis utleieren er en virksomhet. */
  orgNumber?: string;
  /** E-post eller telefon gjesten kan bruke. */
  contact?: string;
  /** Avbestillingsregelen, én setning per linje, på samme språk som `lang`. */
  cancellationLines?: string[];
  /** Husregler, én per linje. Tom liste gir en generell tekst. */
  houseRules?: string[];
  /** Depositum. Uten beløp nevnes bare ansvaret for skade. */
  deposit?: { amount: number; currency?: string } | null;
  checkInTime?: string;
  checkOutTime?: string;
  /** Høyeste antall gjester, hvis det skal stå i vilkårene. */
  maxGuests?: number;
  /** Laveste alder for den som booker. Standard 18. */
  minAge?: number;
}

export interface HostTermsSection {
  heading: string;
  paragraphs: string[];
  /** Punktliste som hører til avsnittet (avbestilling, husregler). */
  list?: string[];
}

export interface HostTerms {
  lang: HostTermsLang;
  title: string;
  sections: HostTermsSection[];
  /** Hele teksten som ren tekst, til e-post eller utskrift. */
  text: string;
}

const clean = (lines?: string[]) => (lines ?? []).map((l) => l.trim()).filter(Boolean);

function money(amount: number, currency: string, lang: HostTermsLang): string {
  const n = new Intl.NumberFormat(lang === "nb" ? "nb-NO" : "en-GB", { maximumFractionDigits: 2 }).format(amount).replace(/ | /g, " ");
  if (currency === "NOK" || currency === "SEK" || currency === "DKK") return lang === "nb" ? `${n} kr` : `${currency} ${n}`;
  return `${currency} ${n}`;
}

function nb(i: HostTermsInput): HostTermsSection[] {
  const host = i.hostName.trim() || "Utleier";
  const who = [host, i.orgNumber && `org.nr. ${i.orgNumber}`].filter(Boolean).join(", ");
  const cancellation = clean(i.cancellationLines);
  const rules = clean(i.houseRules);
  const minAge = i.minAge ?? 18;
  const times = [i.checkInTime && `Innsjekk er fra kl. ${i.checkInTime}.`, i.checkOutTime && `Utsjekk er senest kl. ${i.checkOutTime}.`].filter(Boolean).join(" ");
  return [
    {
      heading: "Avtalen",
      paragraphs: [
        `Disse vilkårene gjelder for opphold booket direkte hos ${who} («utleier»). Avtalen er mellom deg og utleier og er bindende når du har fått bekreftelse på bookingen.`,
        `Den som booker, må være minst ${minAge} år og har ansvaret for alle i reisefølget.${i.contact ? ` Kontakt utleier: ${i.contact}.` : ""}`,
      ],
    },
    {
      heading: "Pris og betaling",
      paragraphs: [
        "Prisen du ser før du betaler, er totalprisen for oppholdet med obligatoriske gebyrer og avgifter. Betaling skjer med kort når du booker, hvis ikke noe annet står i bestillingen.",
      ],
    },
    {
      heading: "Avbestilling",
      paragraphs: [
        cancellation.length ? "Disse reglene gjelder hvis du avbestiller:" : "Avbestillingsreglene står i bestillingen og i bekreftelsen du får.",
        "Refusjon betales tilbake til kortet du betalte med. Vi anbefaler reiseforsikring som dekker avbestilling.",
      ],
      list: cancellation.length ? cancellation : undefined,
    },
    {
      heading: "Angrerett",
      paragraphs: [
        "Angrerettloven gir ikke angrerett ved avtale om overnatting når avtalen gjelder en bestemt dato eller et bestemt tidsrom (angrerettloven § 22 bokstav m). Bookingen kan derfor ikke angres etter loven. Avbestillingsreglene over gjelder i stedet.",
      ],
    },
    {
      heading: "Innsjekk og utsjekk",
      paragraphs: [
        [times, i.maxGuests ? `Det kan bo høyst ${i.maxGuests} personer i boligen.` : "", "Boligen kan bare brukes av det antallet gjester som er oppgitt i bookingen."].filter(Boolean).join(" "),
      ],
    },
    {
      heading: "Husregler",
      paragraphs: [
        rules.length ? "Disse husreglene gjelder under oppholdet:" : "Husreglene du får oppgitt før eller ved ankomst, gjelder under oppholdet. Vis hensyn til naboer, og forlat boligen ryddig.",
        "Ved alvorlige eller gjentatte brudd på husreglene kan utleier avslutte oppholdet uten refusjon.",
      ],
      list: rules.length ? rules : undefined,
    },
    {
      heading: "Depositum og skade",
      paragraphs: [
        i.deposit && i.deposit.amount > 0
          ? `Utleier kan kreve et depositum på ${money(i.deposit.amount, i.deposit.currency ?? "NOK", "nb")}. Det betales tilbake etter oppholdet, med fradrag for dokumentert skade, manglende inventar eller ekstra renhold.`
          : "Det kreves ikke depositum for oppholdet.",
        "Du er ansvarlig for skade på boligen og inventaret som du eller reisefølget ditt forårsaker, utover vanlig slitasje. Si fra til utleier så snart som mulig hvis noe blir ødelagt.",
      ],
    },
    {
      heading: "Mangler og utleiers ansvar",
      paragraphs: [
        "Er noe galt med boligen, må du si fra til utleier med en gang, slik at det kan rettes mens du er der. Krav som først meldes etter oppholdet, kan være vanskeligere å få dekket.",
        "Utleier er ikke ansvarlig for forhold utenfor utleiers kontroll, som vær, strømbrudd, stengte veier eller offentlige pålegg, og heller ikke for tap av eller skade på eiendelene dine, med mindre utleier har vært uaktsom. Må utleier avlyse oppholdet, får du tilbake det du har betalt. Dette begrenser ikke rettigheter du har etter ufravikelig lov.",
      ],
    },
    {
      heading: "Personvern",
      paragraphs: [
        "Utleier behandler opplysningene du oppgir for å gjennomføre bookingen og oppholdet, og for å oppfylle bokføringsplikten. Du kan be utleier om innsyn i og sletting av opplysningene dine.",
      ],
    },
    {
      heading: "Lovvalg",
      paragraphs: ["Avtalen reguleres av norsk rett. Er du forbruker, beholder du rettighetene du har etter ufravikelige regler i landet der du bor."],
    },
  ];
}

function en(i: HostTermsInput): HostTermsSection[] {
  const host = i.hostName.trim() || "The host";
  const who = [host, i.orgNumber && `org. no. ${i.orgNumber}`].filter(Boolean).join(", ");
  const cancellation = clean(i.cancellationLines);
  const rules = clean(i.houseRules);
  const minAge = i.minAge ?? 18;
  const times = [i.checkInTime && `Check-in is from ${i.checkInTime}.`, i.checkOutTime && `Check-out is by ${i.checkOutTime} at the latest.`].filter(Boolean).join(" ");
  return [
    {
      heading: "The agreement",
      paragraphs: [
        `These terms apply to stays booked directly with ${who} ("the host"). The agreement is between you and the host and is binding once your booking has been confirmed.`,
        `The person who books must be at least ${minAge} years old and is responsible for everyone in the party.${i.contact ? ` Contact the host: ${i.contact}.` : ""}`,
      ],
    },
    {
      heading: "Price and payment",
      paragraphs: [
        "The price shown before you pay is the total price for the stay, including mandatory fees and taxes. Payment is made by card when you book, unless the booking says otherwise.",
      ],
    },
    {
      heading: "Cancellation",
      paragraphs: [
        cancellation.length ? "These rules apply if you cancel:" : "The cancellation rules are shown in the booking and in your confirmation.",
        "Refunds are paid back to the card you paid with. We recommend travel insurance that covers cancellation.",
      ],
      list: cancellation.length ? cancellation : undefined,
    },
    {
      heading: "Right of withdrawal",
      paragraphs: [
        "Under the Norwegian Right of Withdrawal Act (angrerettloven) section 22 letter m, there is no statutory right of withdrawal for accommodation booked for a specific date or period. The booking therefore cannot be withdrawn under the Act. The cancellation rules above apply instead.",
      ],
    },
    {
      heading: "Check-in and check-out",
      paragraphs: [
        [times, i.maxGuests ? `No more than ${i.maxGuests} people may stay in the property.` : "", "The property may only be used by the number of guests stated in the booking."].filter(Boolean).join(" "),
      ],
    },
    {
      heading: "House rules",
      paragraphs: [
        rules.length ? "These house rules apply during the stay:" : "The house rules you are given before or on arrival apply during the stay. Please be considerate of neighbours and leave the property tidy.",
        "In the event of serious or repeated breaches of the house rules, the host may end the stay without a refund.",
      ],
      list: rules.length ? rules : undefined,
    },
    {
      heading: "Deposit and damage",
      paragraphs: [
        i.deposit && i.deposit.amount > 0
          ? `The host may require a deposit of ${money(i.deposit.amount, i.deposit.currency ?? "NOK", "en")}. It is returned after the stay, less documented damage, missing items or extra cleaning.`
          : "No deposit is required for the stay.",
        "You are responsible for damage to the property and its contents caused by you or your party, beyond normal wear and tear. Please tell the host as soon as possible if something is damaged.",
      ],
    },
    {
      heading: "Defects and the host's liability",
      paragraphs: [
        "If something is wrong with the property, tell the host straight away so it can be fixed while you are there. Claims first raised after the stay may be harder to have covered.",
        "The host is not liable for matters outside the host's control, such as weather, power cuts, closed roads or orders from public authorities, or for loss of or damage to your belongings, unless the host has been negligent. If the host has to cancel the stay, you get back what you have paid. This does not limit rights you have under mandatory law.",
      ],
    },
    {
      heading: "Privacy",
      paragraphs: [
        "The host processes the information you provide in order to carry out the booking and the stay, and to meet bookkeeping obligations. You can ask the host for access to and deletion of your information.",
      ],
    },
    {
      heading: "Governing law",
      paragraphs: ["The agreement is governed by Norwegian law. If you are a consumer, you keep the rights you have under mandatory rules in the country where you live."],
    },
  ];
}

/** Standard bookingvilkår for en utleier. Brukes på bookingsiden og i bekreftelser. */
export function hostTermsTemplate(input: HostTermsInput): HostTerms {
  const lang: HostTermsLang = input.lang === "en" ? "en" : "nb";
  const sections = lang === "en" ? en(input) : nb(input);
  const title = lang === "en" ? "Booking terms" : "Vilkår for booking";
  const text = [
    title,
    ...sections.map((s, n) =>
      [`${n + 1}. ${s.heading}`, s.paragraphs[0], ...(s.list ?? []).map((l) => `- ${l}`), ...s.paragraphs.slice(1)].filter(Boolean).join("\n"),
    ),
  ].join("\n\n");
  return { lang, title, sections, text };
}
