import type { Locale } from "../config";
import { nb, type Messages } from "./nb";
import { sv } from "./sv";
import { da } from "./da";
import { fi } from "./fi";
import { en } from "./en";

export type { Messages };
export const messages: Record<Locale, Messages> = { nb, sv, da, fi, en };
