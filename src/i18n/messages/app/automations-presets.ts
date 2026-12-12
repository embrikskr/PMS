/**
 * Ferdige oppskrifter i automatisering: navn og forklaring i galleriet på de fem språkene,
 * og innholdet (meldinger, oppgaver, varsler) på svensk, dansk, finsk og engelsk.
 * Norsk innhold står i src/lib/automations/presets.ts og er fasiten. Innholdet brukes bare
 * når verten oppretter en automatisering fra en oppskrift: etterpå er teksten vertens egen.
 */
import type { Locale } from "@/i18n/config";

const nb = {
  booking_confirmation: { name: "Bookingbekreftelse", blurb: "Takk for bookingen, rett etter at den kommer inn. Direktegjester får i tillegg kvittering på e-post." },
  check_in_info: { name: "Innsjekkinfo og gjesteguide", blurb: "Dørkode, veibeskrivelse og guide tre dager før." },
  guidebook: { name: "Gjesteguide", blurb: "Lenke til gjesteguiden en uke før ankomst." },
  welcome_day: { name: "Velkommen i dag", blurb: "Kort hilsen med Wi-Fi på innsjekkdagen." },
  turnover_cleaning: { name: "Utvask etter utsjekk", blurb: "Vaskeoppgave til fast renholder, med sjekkliste." },
  cleaning_done: { name: "Klar for neste gjest", blurb: "Varsle deg når vasken er ferdig." },
  late_checkout: { name: "Tilbud om sen utsjekk", blurb: "Bare når neste natt er ledig." },
  thank_you: { name: "Takk for oppholdet", blurb: "En kort takk på utsjekkdagen." },
  review_request: { name: "Be om anmeldelse", blurb: "Be om en anmeldelse dagen etter utsjekk." },
  payment_reminder: { name: "Betalingspåminnelse", blurb: "Direktebookinger med restbeløp 14 dager før." },
  returning_guest: { name: "Kjent gjest tilbake", blurb: "Merk gjenkommende gjester og si fra til deg." },
  long_stay_midclean: { name: "Mellomvask ved lange opphold", blurb: "Vask midt i oppholdet når gjesten blir minst 7 netter." },
  urgent_message: { name: "Hastemelding fra gjest", blurb: "Varsle på SMS når gjesten skriver om lekkasje, strøm eller nøkkel." },
};

export type PresetText = typeof nb;
export type PresetKey = keyof PresetText;

const sv: PresetText = {
  booking_confirmation: { name: "Bokningsbekräftelse", blurb: "Tack för bokningen, direkt när den kommer in. Direktgäster får dessutom kvitto via e-post." },
  check_in_info: { name: "Incheckningsinfo och gästguide", blurb: "Dörrkod, vägbeskrivning och guide tre dagar före." },
  guidebook: { name: "Gästguide", blurb: "Länk till gästguiden en vecka före ankomst." },
  welcome_day: { name: "Välkommen i dag", blurb: "Kort hälsning med wifi på incheckningsdagen." },
  turnover_cleaning: { name: "Slutstädning efter utcheckning", blurb: "Städuppgift till ordinarie städare, med checklista." },
  cleaning_done: { name: "Klart för nästa gäst", blurb: "Meddela dig när städningen är klar." },
  late_checkout: { name: "Erbjudande om sen utcheckning", blurb: "Bara när nästa natt är ledig." },
  thank_you: { name: "Tack för vistelsen", blurb: "Ett kort tack på utcheckningsdagen." },
  review_request: { name: "Be om omdöme", blurb: "Be om ett omdöme dagen efter utcheckning." },
  payment_reminder: { name: "Betalningspåminnelse", blurb: "Direktbokningar med återstående belopp 14 dagar före." },
  returning_guest: { name: "Återkommande gäst", blurb: "Märk återkommande gäster och meddela dig." },
  long_stay_midclean: { name: "Mellanstädning vid långa vistelser", blurb: "Städning mitt i vistelsen när gästen stannar minst 7 nätter." },
  urgent_message: { name: "Brådskande meddelande från gäst", blurb: "Meddela via SMS när gästen skriver om läckage, ström eller nyckel." },
};

const da: PresetText = {
  booking_confirmation: { name: "Bookingbekræftelse", blurb: "Tak for bookingen, lige efter den kommer ind. Direkte gæster får desuden kvittering på e-mail." },
  check_in_info: { name: "Indtjekningsinfo og gæsteguide", blurb: "Dørkode, rutevejledning og guide tre dage før." },
  guidebook: { name: "Gæsteguide", blurb: "Link til gæsteguiden en uge før ankomst." },
  welcome_day: { name: "Velkommen i dag", blurb: "Kort hilsen med wifi på indtjekningsdagen." },
  turnover_cleaning: { name: "Slutrengøring efter udtjekning", blurb: "Rengøringsopgave til den faste rengøringshjælp, med tjekliste." },
  cleaning_done: { name: "Klar til næste gæst", blurb: "Giv dig besked, når rengøringen er færdig." },
  late_checkout: { name: "Tilbud om sen udtjekning", blurb: "Kun når den næste nat er ledig." },
  thank_you: { name: "Tak for opholdet", blurb: "En kort tak på udtjekningsdagen." },
  review_request: { name: "Bed om anmeldelse", blurb: "Bed om en anmeldelse dagen efter udtjekning." },
  payment_reminder: { name: "Betalingspåmindelse", blurb: "Direkte bookinger med restbeløb 14 dage før." },
  returning_guest: { name: "Kendt gæst tilbage", blurb: "Mærk tilbagevendende gæster, og giv dig besked." },
  long_stay_midclean: { name: "Mellemrengøring ved lange ophold", blurb: "Rengøring midt i opholdet, når gæsten bliver mindst 7 nætter." },
  urgent_message: { name: "Hastebesked fra gæst", blurb: "Giv besked på sms, når gæsten skriver om lækage, strøm eller nøgle." },
};

const fi: PresetText = {
  booking_confirmation: { name: "Varausvahvistus", blurb: "Kiitos varauksesta heti sen saavuttua. Suoraan varanneet saavat lisäksi kuitin sähköpostilla." },
  check_in_info: { name: "Sisäänkirjautumisohjeet ja vierasopas", blurb: "Ovikoodi, ajo-ohjeet ja opas kolme päivää ennen." },
  guidebook: { name: "Vierasopas", blurb: "Linkki vierasoppaaseen viikkoa ennen saapumista." },
  welcome_day: { name: "Tervetuloa tänään", blurb: "Lyhyt tervehdys ja wifi-tiedot sisäänkirjautumispäivänä." },
  turnover_cleaning: { name: "Loppusiivous uloskirjautumisen jälkeen", blurb: "Siivoustehtävä vakituiselle siivoojalle tarkistuslistan kanssa." },
  cleaning_done: { name: "Valmis seuraavalle vieraalle", blurb: "Ilmoittaa sinulle, kun siivous on valmis." },
  late_checkout: { name: "Tarjous myöhäisestä uloskirjautumisesta", blurb: "Vain kun seuraava yö on vapaa." },
  thank_you: { name: "Kiitos käynnistä", blurb: "Lyhyt kiitos uloskirjautumispäivänä." },
  review_request: { name: "Pyydä arvostelua", blurb: "Pyydä arvostelua uloskirjautumisen jälkeisenä päivänä." },
  payment_reminder: { name: "Maksumuistutus", blurb: "Suorat varaukset, joissa on maksamatta, 14 päivää ennen." },
  returning_guest: { name: "Tuttu vieras palaa", blurb: "Merkitsee palaavat vieraat ja ilmoittaa sinulle." },
  long_stay_midclean: { name: "Välisiivous pitkissä oleskeluissa", blurb: "Siivous kesken oleskelun, kun vieras viipyy vähintään 7 yötä." },
  urgent_message: { name: "Kiireellinen viesti vieraalta", blurb: "Ilmoitus tekstiviestillä, kun vieras kirjoittaa vuodosta, sähköstä tai avaimesta." },
};

const en: PresetText = {
  booking_confirmation: { name: "Booking confirmation", blurb: "A thank-you right after the booking comes in. Direct guests also get a receipt by email." },
  check_in_info: { name: "Check-in info and guest guide", blurb: "Door code, directions and guide three days before." },
  guidebook: { name: "Guest guide", blurb: "Link to the guest guide a week before arrival." },
  welcome_day: { name: "Welcome today", blurb: "Short greeting with wifi on check-in day." },
  turnover_cleaning: { name: "Turnover clean after check-out", blurb: "Cleaning task for the regular cleaner, with a checklist." },
  cleaning_done: { name: "Ready for the next guest", blurb: "Notifies you when the cleaning is done." },
  late_checkout: { name: "Late check-out offer", blurb: "Only when the next night is free." },
  thank_you: { name: "Thanks for staying", blurb: "A short thank-you on check-out day." },
  review_request: { name: "Ask for a review", blurb: "Ask for a review the day after check-out." },
  payment_reminder: { name: "Payment reminder", blurb: "Direct bookings with a balance due, 14 days before." },
  returning_guest: { name: "Returning guest", blurb: "Tags returning guests and lets you know." },
  long_stay_midclean: { name: "Mid-stay clean for long stays", blurb: "A clean in the middle of the stay when the guest stays at least 7 nights." },
  urgent_message: { name: "Urgent message from guest", blurb: "Notifies you by SMS when the guest writes about a leak, power or keys." },
};

export const presetText: Record<Locale, PresetText> = { nb, sv, da, fi, en };

/** Oversatt innhold for én handling i en oppskrift (samme rekkefølge som handlingene i PRESETS). */
export interface PresetActionText {
  body?: string;
  subject?: string;
  title?: string;
  description?: string;
  checklist?: string[];
  message?: string;
  tag?: string;
}

export interface PresetContent {
  actions: PresetActionText[];
  /** Nøkkelord for «meldingen inneholder» (bare hastemeldingen). */
  keywords?: string;
}

const svContent: Record<PresetKey, PresetContent> = {
  booking_confirmation: {
    actions: [
      {
        body: "Hej {{guest.first_name}}!\n\nStort tack för bokningen av {{property.name}} från {{booking.check_in}} till {{booking.check_out}}. Vi ser fram emot ditt besök.\n\nNågra dagar före ankomst får du incheckningsinfo och en länk till gästguiden. Hör bara av dig om du undrar över något.\n\nHälsningar {{host.name}}",
      },
    ],
  },
  check_in_info: {
    actions: [
      {
        subject: "Incheckningsinfo för {{property.name}}",
        body: "Hej {{guest.first_name}}, nu närmar det sig!\n\nIncheckning är från kl. {{booking.check_in_time}} {{booking.check_in}}.\n{{property.access_instructions}}\n\nDörrkod:\n{{property.door_code}}\n\nAllt du behöver veta om {{property.name}} (wifi, parkering, tips i närområdet) hittar du här: {{property.guidebook_url}}\n\nTrevlig resa!",
      },
    ],
  },
  guidebook: {
    actions: [
      {
        subject: "Gästguide för {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nSnart är det din tur på {{property.name}}. I gästguiden hittar du vägbeskrivning, parkering, wifi, husregler och tips i närområdet:\n{{property.guidebook_url}}\n\nIncheckningsinfo kommer några dagar före ankomst.\n\nHälsningar {{host.name}}",
      },
    ],
  },
  welcome_day: {
    actions: [
      {
        body: "Välkommen till {{property.name}} i dag, {{guest.first_name}}! Wifi: {{property.wifi_name}} / {{property.wifi_password}}. Parkering: {{property.parking}} Gästguide: {{property.guidebook_url}} Ved, sängkläder eller sen utcheckning? Beställ här: {{booking.addon_url}}",
      },
    ],
  },
  turnover_cleaning: {
    actions: [
      {
        title: "Slutstädning {{property.name}}",
        description: "{{guest.full_name}} checkar ut {{booking.check_out}} kl. {{booking.check_out_time}}.",
        checklist: ["Byt sängkläder och handdukar", "Städa badrum och kök", "Dammsug och torka golv", "Fyll på kaffe, toalettpapper och tvål", "Kontrollera skador och kvarglömda saker"],
      },
    ],
  },
  cleaning_done: { actions: [{ message: "{{property.name}} är städat och klart för nästa gäst." }] },
  late_checkout: {
    actions: [
      {
        body: "Hej {{guest.first_name}}! Hoppas att ni har haft en fin vistelse. Ingen checkar in efter er i morgon, så ni kan få sen utcheckning till kl. 15:00 för 400 kr. Svara «ja» så ordnar vi det.",
      },
    ],
  },
  thank_you: {
    actions: [
      {
        subject: "Tack för vistelsen på {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nStort tack för att ni bodde på {{property.name}}. Vi hoppas att ni hade en fin vistelse och kom hem ordentligt. Glömde ni något, eller är det något vi borde känna till? Svara bara på det här meddelandet.\n\nVälkommen tillbaka!\n\nHälsningar {{host.name}}",
      },
    ],
  },
  review_request: {
    actions: [
      {
        body: "Hej {{guest.first_name}}, tack för att ni bodde på {{property.name}}! Det betyder mycket för oss om du tar dig tid att skriva ett kort omdöme. Välkommen tillbaka en annan gång.\n\nHälsningar {{host.name}}",
      },
    ],
  },
  payment_reminder: {
    actions: [
      {
        subject: "Påminnelse om betalning för {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nDet återstår {{booking.balance_due}} för din vistelse på {{property.name}} ({{booking.check_in}}–{{booking.check_out}}, bokningskod {{booking.code}}). Betala gärna senast en vecka före ankomst.\n\nHälsningar {{host.name}}",
      },
    ],
  },
  returning_guest: {
    actions: [{ tag: "Återkommande" }, { message: "{{guest.full_name}} har bokat {{property.name}} igen ({{booking.check_in}})." }],
  },
  long_stay_midclean: {
    actions: [{ title: "Mellanstädning {{property.name}}", checklist: ["Byt handdukar", "Töm soporna", "Fyll på förbrukningsvaror"] }],
  },
  urgent_message: {
    actions: [{ message: "Möjligt brådskande ärende från {{guest.full_name}} på {{property.name}}. Kolla inkorgen." }],
    keywords: "läcker, läckage, ström, kallt, nyckel, utelåst, kommer inte in, brand, leak, power, locked",
  },
};

const daContent: Record<PresetKey, PresetContent> = {
  booking_confirmation: {
    actions: [
      {
        body: "Hej {{guest.first_name}}!\n\nMange tak for bookingen af {{property.name}} fra {{booking.check_in}} til {{booking.check_out}}. Vi glæder os til at få dig på besøg.\n\nNogle dage før ankomst får du indtjekningsinfo og et link til gæsteguiden. Sig endelig til, hvis du er i tvivl om noget.\n\nHilsen {{host.name}}",
      },
    ],
  },
  check_in_info: {
    actions: [
      {
        subject: "Indtjekningsinfo for {{property.name}}",
        body: "Hej {{guest.first_name}}, nu nærmer det sig!\n\nIndtjekning er fra kl. {{booking.check_in_time}} {{booking.check_in}}.\n{{property.access_instructions}}\n\nDørkode:\n{{property.door_code}}\n\nAlt, du har brug for at vide om {{property.name}} (wifi, parkering, tips i nærområdet), finder du her: {{property.guidebook_url}}\n\nGod tur!",
      },
    ],
  },
  guidebook: {
    actions: [
      {
        subject: "Gæsteguide for {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nSnart er det din tur i {{property.name}}. I gæsteguiden finder du rutevejledning, parkering, wifi, husregler og tips i nærområdet:\n{{property.guidebook_url}}\n\nIndtjekningsinfo kommer nogle dage før ankomst.\n\nHilsen {{host.name}}",
      },
    ],
  },
  welcome_day: {
    actions: [
      {
        body: "Velkommen til {{property.name}} i dag, {{guest.first_name}}! Wifi: {{property.wifi_name}} / {{property.wifi_password}}. Parkering: {{property.parking}} Gæsteguide: {{property.guidebook_url}} Brænde, sengetøj eller sen udtjekning? Bestil her: {{booking.addon_url}}",
      },
    ],
  },
  turnover_cleaning: {
    actions: [
      {
        title: "Slutrengøring {{property.name}}",
        description: "{{guest.full_name}} tjekker ud {{booking.check_out}} kl. {{booking.check_out_time}}.",
        checklist: ["Skift sengetøj og håndklæder", "Gør bad og køkken rent", "Støvsug og vask gulve", "Fyld op med kaffe, toiletpapir og sæbe", "Tjek for skader og glemte ting"],
      },
    ],
  },
  cleaning_done: { actions: [{ message: "{{property.name}} er gjort rent og klar til næste gæst." }] },
  late_checkout: {
    actions: [
      {
        body: "Hej {{guest.first_name}}! Vi håber, I har haft et godt ophold. Der er ingen, der tjekker ind efter jer i morgen, så I kan få sen udtjekning til kl. 15:00 for 400 kr. Svar «ja», så ordner vi det.",
      },
    ],
  },
  thank_you: {
    actions: [
      {
        subject: "Tak for opholdet i {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nMange tak, fordi I boede i {{property.name}}. Vi håber, I havde et godt ophold og kom godt hjem. Har I glemt noget, eller er der noget, vi bør vide? Svar bare på denne besked.\n\nVelkommen tilbage!\n\nHilsen {{host.name}}",
      },
    ],
  },
  review_request: {
    actions: [
      {
        body: "Hej {{guest.first_name}}, tak, fordi I boede i {{property.name}}! Det betyder meget for os, hvis du vil tage dig tid til at skrive en kort anmeldelse. Velkommen tilbage en anden gang.\n\nHilsen {{host.name}}",
      },
    ],
  },
  payment_reminder: {
    actions: [
      {
        subject: "Påmindelse om betaling for {{property.name}}",
        body: "Hej {{guest.first_name}}!\n\nDer mangler {{booking.balance_due}} for dit ophold i {{property.name}} ({{booking.check_in}}–{{booking.check_out}}, bookingkode {{booking.code}}). Betal gerne senest en uge før ankomst.\n\nHilsen {{host.name}}",
      },
    ],
  },
  returning_guest: {
    actions: [{ tag: "Tilbagevendende" }, { message: "{{guest.full_name}} har booket {{property.name}} igen ({{booking.check_in}})." }],
  },
  long_stay_midclean: {
    actions: [{ title: "Mellemrengøring {{property.name}}", checklist: ["Skift håndklæder", "Tøm skraldespanden", "Fyld op med forbrugsvarer"] }],
  },
  urgent_message: {
    actions: [{ message: "Mulig hastesag fra {{guest.full_name}} i {{property.name}}. Tjek indbakken." }],
    keywords: "lækker, lækage, strøm, kold, nøgle, låst ude, kan ikke komme ind, brand, leak, power, locked",
  },
};

const fiContent: Record<PresetKey, PresetContent> = {
  booking_confirmation: {
    actions: [
      {
        body: "Hei {{guest.first_name}}!\n\nSuuri kiitos varauksesta: {{property.name}}, {{booking.check_in}} – {{booking.check_out}}. Odotamme vierailuasi.\n\nMuutamaa päivää ennen saapumista saat sisäänkirjautumisohjeet ja linkin vierasoppaaseen. Kerro, jos sinulla on kysyttävää.\n\nTerveisin {{host.name}}",
      },
    ],
  },
  check_in_info: {
    actions: [
      {
        subject: "Sisäänkirjautumisohjeet: {{property.name}}",
        body: "Hei {{guest.first_name}}, matka lähestyy!\n\nSisäänkirjautuminen alkaa klo {{booking.check_in_time}}, {{booking.check_in}}.\n{{property.access_instructions}}\n\nOvikoodi:\n{{property.door_code}}\n\nKaiken tarvittavan kohteesta {{property.name}} (wifi, pysäköinti, lähialueen vinkit) löydät täältä: {{property.guidebook_url}}\n\nHyvää matkaa!",
      },
    ],
  },
  guidebook: {
    actions: [
      {
        subject: "Vierasopas: {{property.name}}",
        body: "Hei {{guest.first_name}}!\n\nPian on sinun vuorosi: {{property.name}} odottaa. Vierasoppaasta löydät ajo-ohjeet, pysäköinnin, wifin, talon säännöt ja lähialueen vinkit:\n{{property.guidebook_url}}\n\nSisäänkirjautumisohjeet tulevat muutamaa päivää ennen saapumista.\n\nTerveisin {{host.name}}",
      },
    ],
  },
  welcome_day: {
    actions: [
      {
        body: "Tervetuloa tänään, {{guest.first_name}}! Kohde: {{property.name}}. Wifi: {{property.wifi_name}} / {{property.wifi_password}}. Pysäköinti: {{property.parking}} Vierasopas: {{property.guidebook_url}} Polttopuita, liinavaatteet tai myöhäinen uloskirjautuminen? Tilaa täältä: {{booking.addon_url}}",
      },
    ],
  },
  turnover_cleaning: {
    actions: [
      {
        title: "Loppusiivous {{property.name}}",
        description: "{{guest.full_name}} kirjautuu ulos {{booking.check_out}} klo {{booking.check_out_time}}.",
        checklist: ["Vaihda liinavaatteet ja pyyhkeet", "Siivoa kylpyhuone ja keittiö", "Imuroi ja pese lattiat", "Täydennä kahvi, wc-paperi ja saippua", "Tarkista vauriot ja unohtuneet tavarat"],
      },
    ],
  },
  cleaning_done: { actions: [{ message: "{{property.name}} on siivottu ja valmis seuraavalle vieraalle." }] },
  late_checkout: {
    actions: [
      {
        body: "Hei {{guest.first_name}}! Toivottavasti oleskelunne on sujunut hyvin. Huomenna jälkeenne ei tule uusia vieraita, joten voitte saada myöhäisen uloskirjautumisen klo 15.00 asti hintaan 40 €. Vastaa «kyllä», niin järjestämme sen.",
      },
    ],
  },
  thank_you: {
    actions: [
      {
        subject: "Kiitos käynnistä: {{property.name}}",
        body: "Hei {{guest.first_name}}!\n\nSuuri kiitos, että yövyitte kohteessa {{property.name}}. Toivottavasti viihdyitte ja pääsitte turvallisesti kotiin. Unohtuiko jotain, tai onko jotain, mistä meidän olisi hyvä tietää? Vastaa vain tähän viestiin.\n\nTervetuloa uudelleen!\n\nTerveisin {{host.name}}",
      },
    ],
  },
  review_request: {
    actions: [
      {
        body: "Hei {{guest.first_name}}, kiitos, että yövyitte kohteessa {{property.name}}! Meille merkitsee paljon, jos ehdit kirjoittaa lyhyen arvostelun. Tervetuloa toistekin.\n\nTerveisin {{host.name}}",
      },
    ],
  },
  payment_reminder: {
    actions: [
      {
        subject: "Maksumuistutus: {{property.name}}",
        body: "Hei {{guest.first_name}}!\n\nOleskelustasi kohteessa {{property.name}} on maksamatta {{booking.balance_due}} ({{booking.check_in}}–{{booking.check_out}}, varauskoodi {{booking.code}}). Maksathan viimeistään viikkoa ennen saapumista.\n\nTerveisin {{host.name}}",
      },
    ],
  },
  returning_guest: {
    actions: [{ tag: "Palaava vieras" }, { message: "{{guest.full_name}} on varannut kohteen {{property.name}} uudelleen ({{booking.check_in}})." }],
  },
  long_stay_midclean: {
    actions: [{ title: "Välisiivous {{property.name}}", checklist: ["Vaihda pyyhkeet", "Tyhjennä roskat", "Täydennä kulutustarvikkeet"] }],
  },
  urgent_message: {
    actions: [{ message: "Mahdollinen kiireellinen asia: {{guest.full_name}}, {{property.name}}. Tarkista viestit." }],
    keywords: "vuotaa, vuoto, sähkö, kylmä, avain, lukossa, en pääse sisään, palo, leak, power, locked",
  },
};

const enContent: Record<PresetKey, PresetContent> = {
  booking_confirmation: {
    actions: [
      {
        body: "Hi {{guest.first_name}}!\n\nThank you so much for booking {{property.name}} from {{booking.check_in}} to {{booking.check_out}}. We look forward to having you.\n\nA few days before arrival you'll get check-in information and a link to the guest guide. Just let us know if you have any questions.\n\nBest regards, {{host.name}}",
      },
    ],
  },
  check_in_info: {
    actions: [
      {
        subject: "Check-in information for {{property.name}}",
        body: "Hi {{guest.first_name}}, not long now!\n\nCheck-in is from {{booking.check_in_time}} on {{booking.check_in}}.\n{{property.access_instructions}}\n\nDoor code:\n{{property.door_code}}\n\nEverything you need to know about {{property.name}} (wifi, parking, local tips) is here: {{property.guidebook_url}}\n\nSafe travels!",
      },
    ],
  },
  guidebook: {
    actions: [
      {
        subject: "Guest guide for {{property.name}}",
        body: "Hi {{guest.first_name}}!\n\nYour stay at {{property.name}} is coming up. In the guest guide you'll find directions, parking, wifi, house rules and local tips:\n{{property.guidebook_url}}\n\nCheck-in information will follow a few days before arrival.\n\nBest regards, {{host.name}}",
      },
    ],
  },
  welcome_day: {
    actions: [
      {
        body: "Welcome to {{property.name}} today, {{guest.first_name}}! Wifi: {{property.wifi_name}} / {{property.wifi_password}}. Parking: {{property.parking}} Guest guide: {{property.guidebook_url}} Firewood, bed linen or late check-out? Order here: {{booking.addon_url}}",
      },
    ],
  },
  turnover_cleaning: {
    actions: [
      {
        title: "Turnover clean {{property.name}}",
        description: "{{guest.full_name}} checks out on {{booking.check_out}} at {{booking.check_out_time}}.",
        checklist: ["Change bed linen and towels", "Clean bathroom and kitchen", "Vacuum and mop floors", "Restock coffee, toilet paper and soap", "Check for damage and items left behind"],
      },
    ],
  },
  cleaning_done: { actions: [{ message: "{{property.name}} has been cleaned and is ready for the next guest." }] },
  late_checkout: {
    actions: [
      {
        body: "Hi {{guest.first_name}}! We hope you've had a lovely stay. Nobody is checking in after you tomorrow, so you can have a late check-out until 3 pm for [Write price here]. Reply «yes» and we'll sort it out.",
      },
    ],
  },
  thank_you: {
    actions: [
      {
        subject: "Thank you for staying at {{property.name}}",
        body: "Hi {{guest.first_name}}!\n\nThank you so much for staying at {{property.name}}. We hope you had a lovely stay and got home safely. Did you leave anything behind, or is there something we should know? Just reply to this message.\n\nYou're welcome back any time!\n\nBest regards, {{host.name}}",
      },
    ],
  },
  review_request: {
    actions: [
      {
        body: "Hi {{guest.first_name}}, thank you for staying at {{property.name}}! It would mean a lot to us if you took a moment to write a short review. You're welcome back another time.\n\nBest regards, {{host.name}}",
      },
    ],
  },
  payment_reminder: {
    actions: [
      {
        subject: "Payment reminder for {{property.name}}",
        body: "Hi {{guest.first_name}}!\n\nThere is {{booking.balance_due}} outstanding for your stay at {{property.name}} ({{booking.check_in}}–{{booking.check_out}}, booking code {{booking.code}}). Please pay no later than a week before arrival.\n\nBest regards, {{host.name}}",
      },
    ],
  },
  returning_guest: {
    actions: [{ tag: "Returning" }, { message: "{{guest.full_name}} has booked {{property.name}} again ({{booking.check_in}})." }],
  },
  long_stay_midclean: {
    actions: [{ title: "Mid-stay clean {{property.name}}", checklist: ["Change towels", "Empty the bins", "Restock consumables"] }],
  },
  urgent_message: {
    actions: [{ message: "Possibly urgent message from {{guest.full_name}} at {{property.name}}. Check the inbox." }],
    keywords: "leak, leaking, power, cold, key, locked out, can't get in, fire, locked",
  },
};

/** Oversatt innhold per språk. Norsk mangler med vilje: da brukes PRESETS som de er. */
export const presetContent: Record<Exclude<Locale, "nb">, Record<PresetKey, PresetContent>> = { sv: svContent, da: daContent, fi: fiContent, en: enContent };
