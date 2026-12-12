import { formatMoney } from "../billing/money";

/** Øre → «1 234 kr». */
export const nok = (minor: number) => formatMoney(Math.round(minor / 100) * 100, "NOK", { decimals: false });

/** Øre → «1 234,50 kr» (for oppgjør og rapporter). */
export const nok2 = (minor: number) => formatMoney(minor, "NOK", { decimals: true });

export const pctLabel = (n: number) => `${n.toLocaleString("nb-NO", { maximumFractionDigits: 2 })} %`;
