import type { HelpText } from "../help-i18n";

const text: Record<string, HelpText> = {
  "opprett-konto-og-forste-enhet": {
    title: "Skapa konto och första enheten",
    intro: "Vi tar in nya kunder efter överenskommelse. Du skickar en förfrågan och får en personlig länk för att skapa kontot.",
    steps: [
      "Gå till ”Bli kund” och fyll i namn, e-post och hur många enheter du har.",
      "Vi hör av oss och skickar en länk till dig. Öppna den och välj lösenord.",
      "Välj ”Ny enhet” i dashboarden. Ge enheten ett namn, adress, antal sovrum och högsta antal gäster.",
      "Lägg in tid för incheckning och utcheckning. De används i meddelanden och i gästguiden.",
      "Fortsätt med att ansluta kanalerna, se ”Anslut Airbnb, Booking.com och Vrbo”.",
    ],
    tip: "En enhet är allt som kan bokas för sig. Hyr du ut en lägenhet och ett uthyrningsrum i samma hus var för sig skapar du två enheter.",
  },
  "koble-kanalene": {
    title: "Anslut Airbnb, Booking.com och Vrbo",
    intro: "Vi ansluter kanalerna tillsammans med dig när kontot är skapat. Därefter hålls kalender, priser och tillgänglighet lika på alla kanaler.",
    steps: [
      "Meddela oss vilka kanaler du använder och vilka annonser som hör till vilken enhet.",
      "Logga in hos kanalen och godkänn anslutningen när du får besked från oss.",
      "Vi kopplar varje annons till rätt enhet, och kommande bokningar hämtas in i kalendern.",
      "Gå igenom kalendern och priserna innan du börjar ändra dem härifrån.",
    ],
    tip: "Använder du fler kanaler än de här tre? Säg till, så tittar vi på dem samtidigt.",
  },
  "inviter-teamet": {
    title: "Bjud in ditt team",
    intro: "Du kan ge kollegor, städare och redovisningskonsult åtkomst utan att dela ditt lösenord.",
    steps: [
      "Gå till ”Inställningar” och ”Team och roller”.",
      "Skriv in e-postadressen och välj en roll, till exempel administratör, anställd eller städare.",
      "Personen får en inbjudan via e-post och skapar sitt eget lösenord.",
    ],
    tip: "Städare ser bara sina uppgifter och de enheter de ska städa, inte gäster eller ekonomi.",
  },
  "hvor-ofte-oppdateres-kalenderen": {
    title: "Hur ofta uppdateras kalendern?",
    intro: "Bokningar, priser och tillgänglighet skickas löpande mellan Northguest och kanalerna.",
    sections: [
      { h: "Vad händer när det kommer en bokning?", p: "Bokningen läggs in i kalendern, och datumen stängs på de andra kanalerna." },
      { h: "Hur är det med dubbelbokningar?", p: "Skulle två bokningar ändå överlappa får du en avisering direkt, så att du kan reda ut det innan gästerna kommer." },
    ],
  },
  "blokker-datoer-for-eier": {
    title: "Blockera datum för ägaren",
    intro: "Ska du eller ägaren använda boendet själva blockerar du datumen i kalendern, så stängs de på alla kanaler.",
    steps: [
      "Öppna kalendern och markera datumen genom att dra över dem.",
      "Välj ”Blockera” och skriv gärna en anledning, till exempel ”Ägaren använder”.",
      "Blockeringen skickas till alla anslutna kanaler.",
    ],
  },
  "velg-hvor-mye-los-skal-gjore": {
    title: "Välj hur mycket Polaris AI ska göra själv",
    intro: "Polaris AI har två nivåer: ”Förslag” och ”Halvautomatisk”. Du bestämmer vilken som används.",
    sections: [
      { h: "Förslag", p: "Polaris AI skriver ett utkast till varje svar och frågar alltid innan något skickas. Du ser utkastet i inkorgen och trycker på ”Skicka” eller ändrar det först. Det här är standard." },
      { h: "Halvautomatisk", p: "Polaris AI svarar själv på enkla frågor, som incheckning, wifi och parkering. Allt annat, och allt den är osäker på, väntar på dig." },
      { h: "Av", p: "Polaris AI skriver ingenting. Automatiska meddelanden från dina mallar skickas fortfarande." },
    ],
    tip: "Polaris AI svarar bara utifrån det som står i din gästguide och dina husregler. Vet den inte svaret säger den till i stället för att gissa.",
  },
  "lag-en-velkomstmelding": {
    title: "Skapa ett välkomstmeddelande",
    intro: "Ett bra välkomstmeddelande besparar dig många frågor. Northguest skickar det automatiskt före incheckningen.",
    steps: [
      "Gå till ”Meddelanden” och ”Mallar”.",
      "Välj ”Välkomst” och skriv texten. Använd fälten för gästens namn och incheckningstid.",
      "Välj när det ska skickas, till exempel två dagar före ankomst kl. 12.",
      "Spara. Meddelandet skickas automatiskt till gäster med nya bokningar.",
    ],
  },
  "oversettelse-av-meldinger": {
    title: "Översättning av meddelanden",
    intro: "Skriver gästen på ett annat språk ser du både originalet och en översättning i inkorgen.",
    sections: [
      { h: "När du svarar", p: "Skriv på svenska som vanligt. Polaris AI översätter svaret till gästens språk innan det skickas, och du ser båda versionerna." },
      { h: "Vilka språk?", p: "Polaris AI hanterar de flesta stora språk, bland annat engelska, tyska, franska, spanska, nederländska, italienska, polska och de nordiska språken." },
    ],
  },
  "aktiver-kortbetaling": {
    title: "Aktivera kortbetalning",
    intro: "Med kortbetalning kan gäster som bokar direkt betala med kort, Apple Pay eller Google Pay.",
    steps: [
      "Gå till ”Inställningar” och ”Betalning”.",
      "Välj ”Anslut Stripe” och fyll i uppgifterna om företaget och ditt kontonummer hos Stripe.",
      "När Stripe har godkänt kontot aktiverar du kortbetalning för din direktbokningssida.",
    ],
    tip: "Kortavgiften tillkommer och dras av Stripe. Northguest tar 1 % per direktbokning på Start, 0,5 % på Proff och 0 % på Byrå.",
  },
  "nar-kommer-utbetalingen": {
    title: "När kommer utbetalningen?",
    intro: "Det beror på var gästen har betalat.",
    sections: [
      { h: "Airbnb, Booking.com och Vrbo", p: "Kanalerna betalar ut enligt sina egna regler, ofta runt incheckningen. Northguest visar förväntad utbetalning per bokning." },
      { h: "Direktbokningar", p: "Kortbetalningar betalas ut från Stripe till ditt konto, vanligtvis inom några bankdagar." },
    ],
  },
  "automatisk-vask-etter-utsjekk": {
    title: "Automatisk städning efter utcheckning",
    intro: "Northguest kan skapa en städuppgift varje gång en gäst checkar ut och ge den till rätt städare.",
    steps: [
      "Gå till ”Städning” och ”Regler”.",
      "Välj ”Ny regel: städning vid utcheckning” och vilka enheter den gäller.",
      "Välj städare eller städfirma och lägg till en checklista.",
      "Städaren ser uppgiften i mobilen med tidpunkt och checklista.",
    ],
  },
  "gi-vaskebyraet-tilgang": {
    title: "Ge städfirman åtkomst",
    intro: "En städfirma kan få en egen inloggning och bara se de uppgifter den ska utföra.",
    steps: [
      "Gå till ”Inställningar” och ”Team och roller”, och välj ”Bjud in”.",
      "Välj rollen ”Städare” och skriv in städfirmans e-postadress.",
      "Välj vilka enheter den ska ha åtkomst till.",
    ],
    tip: "Städfirman ser inte gästernas namn, telefonnummer eller betalningar.",
  },
  "lag-en-sjekkliste": {
    title: "Skapa en checklista",
    intro: "Checklistor gör att städningen blir likadan varje gång, oavsett vem som gör den.",
    steps: [
      "Gå till ”Städning” och ”Checklistor”, och välj ”Ny checklista”.",
      "Lägg till punkterna, till exempel ”Byt sängkläder” och ”Fyll på kaffe”.",
      "Koppla checklistan till en städregel eller en enhet.",
    ],
  },
  "endre-abonnement": {
    title: "Ändra abonnemang",
    intro: "Du kan byta plan eller ändra antalet enheter när du vill.",
    steps: [
      "Gå till ”Inställningar” och ”Abonnemang”.",
      "Har du 1–3 enheter (Start) kan du ändra antalet direkt. Priset är 149 SEK per enhet och månad och justeras från nästa faktura.",
      "Får du fler än tre enheter begär du en offert på Proff eller Byrå.",
    ],
  },
  "last-ned-faktura": {
    title: "Ladda ner faktura",
    intro: "Alla fakturor finns i Northguest och kan laddas ner som PDF.",
    steps: ["Gå till ”Inställningar” och ”Abonnemang”.", "Välj ”Fakturor” och tryck på den faktura du vill ladda ner."],
  },
  "slett-gjestedata": {
    title: "Radera gästdata",
    intro: "Gäster har rätt att begära att deras uppgifter raderas.",
    steps: [
      "Sök upp gästen under ”Gäster”.",
      "Begär radering för gästen. Namn, kontaktuppgifter och meddelanden raderas eller anonymiseras.",
      "Bokningen sparas utan personuppgifter, eftersom norsk bokföringslagstiftning kräver att försäljningen kan dokumenteras.",
    ],
    tip: "Läs mer om hur vi behandlar data i integritetspolicyn.",
  },
};

export default text;
