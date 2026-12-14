/** Oversatte tekster til listen over underleverandører. Norsk ligger i ../subprocessors.ts. */
import type { Locale } from "@/i18n/config";
import type { SubprocessorText } from "../subprocessors";
import sv from "./sv/subprocessors";
import da from "./da/subprocessors";
import fi from "./fi/subprocessors";
import en from "./en/subprocessors";

export const subprocessorText: Record<Exclude<Locale, "nb">, Record<string, SubprocessorText>> = { sv, da, fi, en };
