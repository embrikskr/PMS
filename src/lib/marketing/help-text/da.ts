import type { HelpText } from "../help-i18n";

const text: Record<string, HelpText> = {
  "opprett-konto-og-forste-enhet": {
    title: "Opret konto og første enhed",
    intro: "Vi tager nye kunder ind efter aftale. Du sender en forespørgsel og får et personligt link til at oprette kontoen.",
    steps: [
      "Gå til »Bliv kunde«, og udfyld navn, e-mail og hvor mange enheder du har.",
      "Vi kontakter dig og sender dig et link. Åbn det, og vælg en adgangskode.",
      "Vælg »Ny enhed« i dashboardet. Giv enheden et navn, en adresse, antal soveværelser og maks. antal gæster.",
      "Angiv tidspunkt for indtjekning og udtjekning. De bruges i beskeder og i gæsteguiden.",
      "Fortsæt med at tilslutte kanalerne, se »Tilslut Airbnb, Booking.com og Vrbo«.",
    ],
    tip: "En enhed er alt, der kan bookes for sig. Lejer du en lejlighed og et værelse ud i samme hus hver for sig, opretter du to enheder.",
  },
  "koble-kanalene": {
    title: "Tilslut Airbnb, Booking.com og Vrbo",
    intro: "Vi tilslutter kanalerne sammen med dig, når kontoen er oprettet. Derefter holdes kalender, priser og tilgængelighed ens på alle kanaler.",
    steps: [
      "Giv os besked om, hvilke kanaler du bruger, og hvilke annoncer der hører til hvilken enhed.",
      "Log ind hos kanalen, og godkend tilslutningen, når du får besked fra os.",
      "Vi knytter hver annonce til den rigtige enhed, og fremtidige bookinger hentes ind i kalenderen.",
      "Gennemgå kalenderen og priserne, før du begynder at ændre dem herfra.",
    ],
    tip: "Bruger du flere kanaler end de tre? Sig til, så ser vi på dem samtidig.",
  },
  "inviter-teamet": {
    title: "Inviter dit team",
    intro: "Du kan give kolleger, rengøringshjælp og bogholder adgang uden at dele din adgangskode.",
    steps: [
      "Gå til »Indstillinger« og »Team og roller«.",
      "Skriv e-mailadressen, og vælg en rolle, for eksempel administrator, medarbejder eller rengøring.",
      "Personen får en invitation på e-mail og opretter sin egen adgangskode.",
    ],
    tip: "Rengøringshjælpen ser kun sine opgaver og de enheder, der skal gøres rent, ikke gæster eller økonomi.",
  },
  "hvor-ofte-oppdateres-kalenderen": {
    title: "Hvor ofte opdateres kalenderen?",
    intro: "Bookinger, priser og tilgængelighed sendes løbende mellem Northguest og kanalerne.",
    sections: [
      { h: "Hvad sker der, når der kommer en booking?", p: "Bookingen lægges i kalenderen, og datoerne lukkes på de andre kanaler." },
      { h: "Hvad med dobbeltbookinger?", p: "Skulle to bookinger alligevel overlappe, får du besked med det samme, så du kan rydde op, før gæsterne kommer." },
    ],
  },
  "blokker-datoer-for-eier": {
    title: "Blokér datoer til ejeren",
    intro: "Skal du eller ejeren selv bruge stedet, blokerer du datoerne i kalenderen, så lukkes de på alle kanaler.",
    steps: [
      "Åbn kalenderen, og markér datoerne ved at trække hen over dem.",
      "Vælg »Blokér«, og skriv gerne en grund, for eksempel »Ejeren bruger«.",
      "Blokeringen sendes til alle tilsluttede kanaler.",
    ],
  },
  "velg-hvor-mye-los-skal-gjore": {
    title: "Vælg, hvor meget Polaris AI skal gøre selv",
    intro: "Polaris AI har to niveauer: »Forslag« og »Halvautomatisk«. Du bestemmer, hvilket der bruges.",
    sections: [
      { h: "Forslag", p: "Polaris AI skriver et udkast til hvert svar og spørger altid, før noget sendes. Du ser udkastet i indbakken og trykker »Send« eller ændrer det først. Det er standard." },
      { h: "Halvautomatisk", p: "Polaris AI svarer selv på enkle spørgsmål, som indtjekning, wifi og parkering. Alt andet, og alt den er usikker på, venter på dig." },
      { h: "Fra", p: "Polaris AI skriver ingenting. Automatiske beskeder fra dine skabeloner sendes stadig." },
    ],
    tip: "Polaris AI svarer kun ud fra det, der står i din gæsteguide og dine husregler. Kender den ikke svaret, siger den til i stedet for at gætte.",
  },
  "lag-en-velkomstmelding": {
    title: "Lav en velkomstbesked",
    intro: "En god velkomstbesked sparer dig for mange spørgsmål. Northguest sender den automatisk før indtjekning.",
    steps: [
      "Gå til »Automatisering« og »Beskedskabeloner«.",
      "Vælg »Velkomst«, og skriv teksten. Brug felterne til gæstens navn og indtjekningstidspunkt.",
      "Vælg, hvornår den skal sendes, for eksempel to dage før ankomst kl. 12.",
      "Gem. Beskeden sendes automatisk til gæster med nye bookinger.",
    ],
  },
  "oversettelse-av-meldinger": {
    title: "Oversættelse af beskeder",
    intro: "Skriver gæsten på et andet sprog, ser du både originalen og en oversættelse i indbakken.",
    sections: [
      { h: "Når du svarer", p: "Skriv på dansk som normalt. Polaris AI oversætter svaret til gæstens sprog, før det sendes, og du ser begge versioner." },
      { h: "Hvilke sprog?", p: "Polaris AI håndterer de fleste store sprog, blandt andet engelsk, tysk, fransk, spansk, nederlandsk, italiensk, polsk og de nordiske sprog." },
    ],
  },
  "aktiver-kortbetaling": {
    title: "Aktivér kortbetaling",
    intro: "Med kortbetaling kan gæster, der booker direkte, betale med kort, Apple Pay eller Google Pay.",
    steps: [
      "Gå til »Indstillinger« og »Betaling«.",
      "Vælg »Tilslut Stripe«, og udfyld oplysningerne om virksomheden og dit kontonummer hos Stripe.",
      "Når Stripe har godkendt kontoen, slår du kortbetaling til for din side til direkte booking.",
    ],
    tip: "Kortgebyret kommer oveni og trækkes af Stripe. Northguest tager 1 % pr. direkte booking på Start, 0,5 % på Proff og 0 % på Byrå.",
  },
  "nar-kommer-utbetalingen": {
    title: "Hvornår kommer udbetalingen?",
    intro: "Det afhænger af, hvor gæsten har betalt.",
    sections: [
      { h: "Airbnb, Booking.com og Vrbo", p: "Kanalerne udbetaler efter deres egne regler, ofte omkring indtjekning. Northguest viser den forventede udbetaling pr. booking." },
      { h: "Direkte bookinger", p: "Kortbetalinger udbetales fra Stripe til din konto, normalt inden for nogle hverdage." },
    ],
  },
  "automatisk-vask-etter-utsjekk": {
    title: "Automatisk rengøring efter udtjekning",
    intro: "Northguest kan oprette en rengøringsopgave, hver gang en gæst tjekker ud, og give den til den rigtige rengøringshjælp.",
    steps: [
      "Gå til »Rengøring« og »Regler«.",
      "Vælg »Ny regel: rengøring ved udtjekning«, og vælg, hvilke enheder den gælder for.",
      "Vælg rengøringshjælp eller rengøringsfirma, og tilføj en tjekliste.",
      "Rengøringshjælpen ser opgaven på mobilen med tidspunkt og tjekliste.",
    ],
  },
  "gi-vaskebyraet-tilgang": {
    title: "Giv rengøringsfirmaet adgang",
    intro: "Et rengøringsfirma kan få sit eget login og kun se de opgaver, det skal udføre.",
    steps: [
      "Gå til »Indstillinger« og »Team og roller«, og vælg »Inviter«.",
      "Vælg rollen »Rengøring«, og skriv firmaets e-mail.",
      "Vælg, hvilke enheder de skal have adgang til.",
    ],
    tip: "Firmaet ser ikke gæsternes navne, telefonnumre eller betalinger.",
  },
  "lag-en-sjekkliste": {
    title: "Lav en tjekliste",
    intro: "Tjeklister sørger for, at rengøringen bliver ens hver gang, uanset hvem der udfører den.",
    steps: [
      "Gå til »Rengøring« og »Tjeklister«, og vælg »Ny tjekliste«.",
      "Tilføj punkterne, for eksempel »Skift sengetøj« og »Fyld kaffe op«.",
      "Knyt tjeklisten til en rengøringsregel eller en enhed.",
    ],
  },
  "endre-abonnement": {
    title: "Ændr abonnement",
    intro: "Du kan skifte plan eller ændre antallet af enheder, når du vil.",
    steps: [
      "Gå til »Indstillinger« og »Abonnement«.",
      "Har du 1–3 enheder (Start), kan du ændre antallet direkte. Prisen er 199 DKK pr. enhed pr. måned og justeres fra næste faktura.",
      "Får du flere end tre enheder, beder du om et tilbud på Proff eller Byrå.",
    ],
  },
  "last-ned-faktura": {
    title: "Download faktura",
    intro: "Alle fakturaer ligger i Northguest og kan downloades som PDF.",
    steps: ["Gå til »Indstillinger« og »Abonnement«.", "Vælg »Fakturaer«, og tryk på den faktura, du vil downloade."],
  },
  "slett-gjestedata": {
    title: "Slet gæstedata",
    intro: "Gæster har ret til at bede om, at deres oplysninger slettes.",
    steps: [
      "Søg gæsten frem under »Gæster«.",
      "Bed om sletning for gæsten. Navn, kontaktoplysninger og beskeder slettes eller anonymiseres.",
      "Bookingen bevares uden personoplysninger, fordi den norske bogføringslov kræver, at salget kan dokumenteres.",
    ],
    tip: "Læs mere om, hvordan vi behandler data, i privatlivspolitikken.",
  },
};

export default text;
