"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useI18n } from "@/i18n/client";
import { localizedHref } from "@/i18n/routing";

/**
 * Lenke som beholder språkprefikset (/sv, /da, /fi, /en) på markedssidene.
 * Lenker ut av nettsiden (/registrer, /logg-inn, /app), til sider som bare finnes på norsk og eksterne lenker er urørt.
 */
export function LocalLink({ href, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { locale } = useI18n();
  return <Link href={localizedHref(href, locale)} {...rest} />;
}
