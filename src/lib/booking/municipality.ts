/**
 * Kommunenummer for steder i demodataene, brukt når eiendommen ikke har municipalityCode.
 * Avgjør om besøksbidrag gjelder (se LODGING_TAX_RULES i billing/tax).
 */
const BY_CITY: Record<string, string> = {
  Tromsø: "5501",
  Reine: "1874",
  Balestrand: "4645",
  Bergen: "4601",
  Oslo: "0301",
  Trysil: "3421",
  Øyer: "3440",
  Svolvær: "1865",
  Henningsvær: "1865",
  Stranda: "1525",
  Geiranger: "1525",
};

export function municipalityFromCity(city: string | null | undefined): string | null {
  return (city && BY_CITY[city.trim()]) || null;
}
