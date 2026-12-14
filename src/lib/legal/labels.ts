/**
 * Faste tekster rundt de juridiske dokumentene (ikke selve innholdet, som ligger i ./docs/<språk>/).
 * Den norske teksten er originalen. De andre språkene er oversettelser, og sier det selv.
 */
import type { Locale } from "@/i18n/config";

export type LegalDocId = "vilkar" | "personvern" | "databehandleravtale" | "underleverandorer" | "informasjonskapsler";

export interface LegalLabels {
  draft: string;
  updated: string;
  contents: string;
  seeAlso: string;
  and: string;
  /** Navn på dokumentene i løpende tekst (små bokstaver der språket gjør det). */
  docs: Record<LegalDocId, string>;
  contactForm: string;
  orgNo: string;
  orgNoCap: string;
  supplierOf: (product: string) => string;
  /** Vises under ingressen på oversatte dokumenter. Tom på norsk. */
  translation: string;
  print: string;
}

export const legalLabels: Record<Locale, LegalLabels> = {
  nb: {
    draft: "Utkast. Teksten må kvalitetssikres juridisk før lansering.",
    updated: "Sist oppdatert",
    contents: "Innhold",
    seeAlso: "Se også",
    and: "og",
    docs: { vilkar: "vilkår", personvern: "personvernerklæring", databehandleravtale: "databehandleravtale", underleverandorer: "underleverandører", informasjonskapsler: "informasjonskapsler" },
    contactForm: "kontaktskjemaet",
    orgNo: "org.nr.",
    orgNoCap: "Org.nr.",
    supplierOf: (p) => `leverandøren av ${p}`,
    translation: "",
    print: "Skriv ut eller lagre som PDF",
  },
  sv: {
    draft: "Utkast. Texten ska granskas juridiskt före lansering.",
    updated: "Senast uppdaterad",
    contents: "Innehåll",
    seeAlso: "Se även",
    and: "och",
    docs: { vilkar: "villkor", personvern: "integritetspolicy", databehandleravtale: "personuppgiftsbiträdesavtal", underleverandorer: "underleverantörer", informasjonskapsler: "kakor" },
    contactForm: "kontaktformuläret",
    orgNo: "norskt org.nr",
    orgNoCap: "Norskt org.nr",
    supplierOf: (p) => `leverantören av ${p}`,
    translation: "Det här är en översättning. Om texterna skiljer sig åt gäller den norska versionen.",
    print: "Skriv ut eller spara som PDF",
  },
  da: {
    draft: "Udkast. Teksten skal gennemgås juridisk før lancering.",
    updated: "Sidst opdateret",
    contents: "Indhold",
    seeAlso: "Se også",
    and: "og",
    docs: { vilkar: "vilkår", personvern: "privatlivspolitik", databehandleravtale: "databehandleraftale", underleverandorer: "underleverandører", informasjonskapsler: "cookies" },
    contactForm: "kontaktformularen",
    orgNo: "norsk org.nr.",
    orgNoCap: "Norsk org.nr.",
    supplierOf: (p) => `leverandøren af ${p}`,
    translation: "Dette er en oversættelse. Hvis teksterne afviger fra hinanden, gælder den norske version.",
    print: "Udskriv eller gem som PDF",
  },
  fi: {
    draft: "Luonnos. Teksti tarkistetaan juridisesti ennen julkaisua.",
    updated: "Päivitetty viimeksi",
    contents: "Sisältö",
    seeAlso: "Katso myös",
    and: "ja",
    docs: { vilkar: "ehdot", personvern: "tietosuojaseloste", databehandleravtale: "tietojenkäsittelysopimus", underleverandorer: "alihankkijat", informasjonskapsler: "evästeet" },
    contactForm: "yhteydenottolomakkeella",
    orgNo: "norjalainen y-tunnus",
    orgNoCap: "Norjalainen y-tunnus",
    supplierOf: (p) => `palvelun ${p} toimittaja`,
    translation: "Tämä on käännös. Jos tekstit poikkeavat toisistaan, norjankielinen versio on ratkaiseva.",
    print: "Tulosta tai tallenna PDF-tiedostona",
  },
  en: {
    draft: "Draft. The text must be reviewed by a lawyer before launch.",
    updated: "Last updated",
    contents: "Contents",
    seeAlso: "See also",
    and: "and",
    docs: { vilkar: "terms", personvern: "privacy policy", databehandleravtale: "data processing agreement", underleverandorer: "subprocessors", informasjonskapsler: "cookies" },
    contactForm: "the contact form",
    orgNo: "Norwegian org. no.",
    orgNoCap: "Norwegian org. no.",
    supplierOf: (p) => `the provider of ${p}`,
    translation: "This is a translation. If the texts differ, the Norwegian version applies.",
    print: "Print or save as PDF",
  },
};
