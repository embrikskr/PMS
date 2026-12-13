import type { Locale } from "@/i18n/config";

/** Tekster til /bli-kunde (forespørsel om å bli kunde mens åpen registrering er skrudd av). */
export interface JoinText {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  text: string;
  points: string[];
  submit: string;
  success: string;
  company: string;
}

export const joinText: Record<Locale, JoinText> = {
  nb: {
    metaTitle: "Bli kunde",
    metaDescription: "Fortell oss om utleien din, så tar vi kontakt og setter opp kontoen.",
    eyebrow: "Bli kunde",
    title: "Fortell oss om utleien din.",
    text: "Vi tar inn nye kunder etter avtale, så vi kan hjelpe hver enkelt godt i gang. Send oss noen linjer, så tar vi kontakt.",
    points: ["Vi svarer på e-post", "Vi setter opp kontoen sammen med deg", "Hjelp med å flytte fra systemet du bruker i dag"],
    submit: "Send forespørsel",
    success: "Vi har fått forespørselen din og tar kontakt.",
    company: "Firma eller utleienavn",
  },
  sv: {
    metaTitle: "Bli kund",
    metaDescription: "Berätta om din uthyrning, så hör vi av oss och sätter upp kontot.",
    eyebrow: "Bli kund",
    title: "Berätta om din uthyrning.",
    text: "Vi tar in nya kunder efter överenskommelse, så att vi kan hjälpa var och en ordentligt igång. Skicka några rader, så hör vi av oss.",
    points: ["Vi svarar via e-post", "Vi sätter upp kontot tillsammans med dig", "Hjälp med att flytta från systemet du använder i dag"],
    submit: "Skicka förfrågan",
    success: "Vi har fått din förfrågan och hör av oss.",
    company: "Företag eller uthyrningsnamn",
  },
  da: {
    metaTitle: "Bliv kunde",
    metaDescription: "Fortæl os om din udlejning, så kontakter vi dig og sætter kontoen op.",
    eyebrow: "Bliv kunde",
    title: "Fortæl os om din udlejning.",
    text: "Vi tager nye kunder ind efter aftale, så vi kan hjælpe hver enkelt godt i gang. Send os et par linjer, så kontakter vi dig.",
    points: ["Vi svarer på e-mail", "Vi sætter kontoen op sammen med dig", "Hjælp med at flytte fra det system, du bruger i dag"],
    submit: "Send forespørgsel",
    success: "Vi har modtaget din forespørgsel og kontakter dig.",
    company: "Firma eller udlejningsnavn",
  },
  fi: {
    metaTitle: "Tule asiakkaaksi",
    metaDescription: "Kerro vuokrauksestasi, niin otamme yhteyttä ja avaamme tilin.",
    eyebrow: "Tule asiakkaaksi",
    title: "Kerro meille vuokrauksestasi.",
    text: "Otamme uusia asiakkaita sopimuksen mukaan, jotta voimme auttaa jokaisen hyvin alkuun. Lähetä muutama rivi, niin otamme yhteyttä.",
    points: ["Vastaamme sähköpostitse", "Avaamme tilin yhdessä kanssasi", "Apua siirtymiseen nykyisestä järjestelmästäsi"],
    submit: "Lähetä pyyntö",
    success: "Olemme saaneet pyyntösi ja otamme yhteyttä.",
    company: "Yritys tai vuokrauksen nimi",
  },
  en: {
    metaTitle: "Become a customer",
    metaDescription: "Tell us about your rentals, and we'll get in touch and set up your account.",
    eyebrow: "Become a customer",
    title: "Tell us about your rentals.",
    text: "We take on new customers by agreement, so we can help each one get properly started. Send us a few lines and we'll get in touch.",
    points: ["We reply by email", "We set up your account together with you", "Help moving from the system you use today"],
    submit: "Send request",
    success: "We've received your request and will get in touch.",
    company: "Company or rental name",
  },
};
