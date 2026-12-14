/**
 * De juridiske dokumentene på alle språk. Norsk (./nb) er originalen, de andre er oversettelser
 * med samme punkter i samme rekkefølge. Endres et punkt, må det endres i alle fem.
 */
import type { ComponentType } from "react";
import type { Locale } from "@/i18n/config";
import type { LegalDocId } from "../labels";
import nbVilkar from "./nb/vilkar";
import nbPersonvern from "./nb/personvern";
import nbDpa from "./nb/databehandleravtale";
import nbSubprocessors from "./nb/underleverandorer";
import nbCookies from "./nb/informasjonskapsler";
import svVilkar from "./sv/vilkar";
import svPersonvern from "./sv/personvern";
import svDpa from "./sv/databehandleravtale";
import svSubprocessors from "./sv/underleverandorer";
import svCookies from "./sv/informasjonskapsler";
import daVilkar from "./da/vilkar";
import daPersonvern from "./da/personvern";
import daDpa from "./da/databehandleravtale";
import daSubprocessors from "./da/underleverandorer";
import daCookies from "./da/informasjonskapsler";
import fiVilkar from "./fi/vilkar";
import fiPersonvern from "./fi/personvern";
import fiDpa from "./fi/databehandleravtale";
import fiSubprocessors from "./fi/underleverandorer";
import fiCookies from "./fi/informasjonskapsler";
import enVilkar from "./en/vilkar";
import enPersonvern from "./en/personvern";
import enDpa from "./en/databehandleravtale";
import enSubprocessors from "./en/underleverandorer";
import enCookies from "./en/informasjonskapsler";

export const legalDocs: Record<Locale, Record<LegalDocId, ComponentType>> = {
  nb: { vilkar: nbVilkar, personvern: nbPersonvern, databehandleravtale: nbDpa, underleverandorer: nbSubprocessors, informasjonskapsler: nbCookies },
  sv: { vilkar: svVilkar, personvern: svPersonvern, databehandleravtale: svDpa, underleverandorer: svSubprocessors, informasjonskapsler: svCookies },
  da: { vilkar: daVilkar, personvern: daPersonvern, databehandleravtale: daDpa, underleverandorer: daSubprocessors, informasjonskapsler: daCookies },
  fi: { vilkar: fiVilkar, personvern: fiPersonvern, databehandleravtale: fiDpa, underleverandorer: fiSubprocessors, informasjonskapsler: fiCookies },
  en: { vilkar: enVilkar, personvern: enPersonvern, databehandleravtale: enDpa, underleverandorer: enSubprocessors, informasjonskapsler: enCookies },
};

/** Sidetitler (fanen i nettleseren). */
export const legalTitles: Record<Locale, Record<LegalDocId, string>> = {
  nb: { vilkar: "Vilkår", personvern: "Personvernerklæring", databehandleravtale: "Databehandleravtale", underleverandorer: "Underleverandører", informasjonskapsler: "Informasjonskapsler" },
  sv: { vilkar: "Villkor", personvern: "Integritetspolicy", databehandleravtale: "Personuppgiftsbiträdesavtal", underleverandorer: "Underleverantörer", informasjonskapsler: "Kakor" },
  da: { vilkar: "Vilkår", personvern: "Privatlivspolitik", databehandleravtale: "Databehandleraftale", underleverandorer: "Underleverandører", informasjonskapsler: "Cookies" },
  fi: { vilkar: "Ehdot", personvern: "Tietosuojaseloste", databehandleravtale: "Tietojenkäsittelysopimus", underleverandorer: "Alihankkijat", informasjonskapsler: "Evästeet" },
  en: { vilkar: "Terms", personvern: "Privacy policy", databehandleravtale: "Data processing agreement", underleverandorer: "Subprocessors", informasjonskapsler: "Cookies" },
};
