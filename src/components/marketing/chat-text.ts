import type { Locale } from "@/i18n/config";

/** Tekster til chat-vinduet på nettsiden (SiteChat). */
export interface ChatText {
  role: string;
  greeting: string;
  contact: string;
  placeholder: string;
  send: string;
  open: string;
  close: string;
  typing: string;
  noAnswer: string;
  error: string;
  busy: string;
  note: string;
  privacy: string;
}

export const chatText: Record<Locale, ChatText> = {
  nb: {
    role: "AI-assistent",
    greeting: "Hei! Jeg er Polaris AI, assistenten i Northguest. Lurer du på noe om systemet, prisene eller hvordan du kommer i gang?",
    contact: "Kontakt oss",
    placeholder: "Spør Polaris AI om noe",
    send: "Send",
    open: "Åpne chat med Polaris AI",
    close: "Lukk chat",
    typing: "Polaris AI skriver …",
    noAnswer: "Det har jeg ikke et sikkert svar på. Ta kontakt, så svarer vi deg direkte.",
    error: "Noe gikk galt. Prøv igjen om litt, eller ta kontakt.",
    busy: "Det ble mange spørsmål på kort tid. Vent litt og prøv igjen.",
    note: "Polaris AI er en AI og kan ta feil. Ikke skriv personopplysninger.",
    privacy: "Personvern",
  },
  sv: {
    role: "AI-assistent",
    greeting: "Hej! Jag är Polaris AI, assistenten i Northguest. Undrar du något om systemet, priserna eller hur du kommer igång?",
    contact: "Kontakta oss",
    placeholder: "Fråga Polaris AI något",
    send: "Skicka",
    open: "Öppna chatten med Polaris AI",
    close: "Stäng chatten",
    typing: "Polaris AI skriver …",
    noAnswer: "Det har jag inget säkert svar på. Kontakta oss, så svarar vi dig direkt.",
    error: "Något gick fel. Försök igen om en stund, eller kontakta oss.",
    busy: "Det blev många frågor på kort tid. Vänta lite och försök igen.",
    note: "Polaris AI är en AI och kan ha fel. Skriv inga personuppgifter.",
    privacy: "Integritet",
  },
  da: {
    role: "AI-assistent",
    greeting: "Hej! Jeg er Polaris AI, assistenten i Northguest. Er du i tvivl om noget ved systemet, priserne eller hvordan du kommer i gang?",
    contact: "Kontakt os",
    placeholder: "Spørg Polaris AI om noget",
    send: "Send",
    open: "Åbn chat med Polaris AI",
    close: "Luk chat",
    typing: "Polaris AI skriver …",
    noAnswer: "Det har jeg ikke et sikkert svar på. Kontakt os, så svarer vi dig direkte.",
    error: "Noget gik galt. Prøv igen om lidt, eller kontakt os.",
    busy: "Der kom mange spørgsmål på kort tid. Vent lidt og prøv igen.",
    note: "Polaris AI er en AI og kan tage fejl. Skriv ikke personoplysninger.",
    privacy: "Privatliv",
  },
  fi: {
    role: "Tekoälyavustaja",
    greeting: "Hei! Olen Polaris AI, Northguestin avustaja. Onko sinulla kysyttävää järjestelmästä, hinnoista tai käyttöönotosta?",
    contact: "Ota yhteyttä",
    placeholder: "Kysy Polaris AI:lta",
    send: "Lähetä",
    open: "Avaa keskustelu Polaris AI:n kanssa",
    close: "Sulje keskustelu",
    typing: "Polaris AI kirjoittaa …",
    noAnswer: "Tähän minulla ei ole varmaa vastausta. Ota yhteyttä, niin vastaamme sinulle suoraan.",
    error: "Jokin meni vikaan. Yritä hetken kuluttua uudelleen tai ota yhteyttä.",
    busy: "Kysymyksiä tuli paljon lyhyessä ajassa. Odota hetki ja yritä uudelleen.",
    note: "Polaris AI on tekoäly ja voi erehtyä. Älä kirjoita henkilötietoja.",
    privacy: "Tietosuoja",
  },
  en: {
    role: "AI assistant",
    greeting: "Hi! I'm Polaris AI, the assistant in Northguest. Anything you'd like to know about the system, pricing or getting started?",
    contact: "Contact us",
    placeholder: "Ask Polaris AI a question",
    send: "Send",
    open: "Open chat with Polaris AI",
    close: "Close chat",
    typing: "Polaris AI is writing …",
    noAnswer: "I don't have a reliable answer to that. Get in touch and we'll reply directly.",
    error: "Something went wrong. Try again in a moment, or get in touch.",
    busy: "That was a lot of questions in a short time. Wait a little and try again.",
    note: "Polaris AI is an AI and can be wrong. Don't share personal data.",
    privacy: "Privacy",
  },
};
