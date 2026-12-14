import { ChannexClient, CHANNEX_PRODUCTION_URL, CHANNEX_STAGING_URL } from "./channex/client";
import { createChannexProvider } from "./channex/provider";
import { createICalProvider } from "./ical/provider";
import type { ChannelProvider } from "./provider";
import type { ChannelConnection, ProviderId } from "./types";

/**
 * Hvilke providere som er på styres kun av miljøvariabler:
 *
 *   CHANNEX_ENABLED=true          slår på Channex (av som standard)
 *   CHANNEX_API_KEY=...           API-nøkkel fra Channex
 *   CHANNEX_ENV=staging|production  (standard: staging)
 *   CHANNEX_WEBHOOK_SECRET=...    verdien vi legger i egendefinert header på webhooken
 *
 * iCal er alltid på.
 */
export interface ChannelConfig {
  channex: {
    enabled: boolean;
    apiKey: string | null;
    baseUrl: string;
    webhookSecret: string | null;
  };
  cronSecret: string | null;
  /** Brukes i UID-er i eksporterte kalendere. */
  icalUidDomain: string;
}

export function readChannelConfig(env: Record<string, string | undefined> = process.env): ChannelConfig {
  const enabled = env.CHANNEX_ENABLED === "true" || env.CHANNEX_ENABLED === "1";
  const production = env.CHANNEX_ENV === "production";
  return {
    channex: {
      enabled: enabled && !!env.CHANNEX_API_KEY,
      apiKey: env.CHANNEX_API_KEY || null,
      baseUrl: env.CHANNEX_BASE_URL || (production ? CHANNEX_PRODUCTION_URL : CHANNEX_STAGING_URL),
      webhookSecret: env.CHANNEX_WEBHOOK_SECRET || null,
    },
    cronSecret: env.CRON_SECRET || null,
    icalUidDomain: env.ICAL_UID_DOMAIN || "northguest.com",
  };
}

export class ProviderRegistry {
  private readonly providers = new Map<ProviderId, ChannelProvider>();

  constructor(providers: ChannelProvider[]) {
    for (const p of providers) this.providers.set(p.id, p);
  }

  static fromConfig(config: ChannelConfig = readChannelConfig()): ProviderRegistry {
    const list: ChannelProvider[] = [createICalProvider()];
    if (config.channex.enabled && config.channex.apiKey) {
      list.push(
        createChannexProvider({
          client: new ChannexClient({ apiKey: config.channex.apiKey, baseUrl: config.channex.baseUrl }),
        }),
      );
    }
    return new ProviderRegistry(list);
  }

  get(id: ProviderId): ChannelProvider | null {
    return this.providers.get(id) ?? null;
  }

  isEnabled(id: ProviderId): boolean {
    return this.providers.has(id);
  }

  forConnection(connection: ChannelConnection): ChannelProvider | null {
    return this.get(connection.provider);
  }

  enabledProviders(): ProviderId[] {
    return [...this.providers.keys()];
  }
}
