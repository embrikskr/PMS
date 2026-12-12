// Kun for serveren: bruker service_role-nøkkelen.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ChannexClient } from "@/lib/channels/channex/client";
import { readChannelConfig } from "@/lib/channels/config";
import { SupabaseChannelStore } from "@/lib/channels/supabase-store";
import { createAdminClient } from "@/lib/supabase/server";
import { buildTransports, readInboxConfig, sendMessage as send, type InboxDeps } from "./service";
import { SupabaseInboxStore } from "./supabase-store";
import type { SentMessage } from "./types";

export function createInboxDeps(): InboxDeps {
  const db = createAdminClient() as unknown as SupabaseClient;
  const channelCfg = readChannelConfig();
  const channexClient =
    channelCfg.channex.enabled && channelCfg.channex.apiKey
      ? new ChannexClient({ apiKey: channelCfg.channex.apiKey, baseUrl: channelCfg.channex.baseUrl })
      : null;
  return {
    store: new SupabaseInboxStore(db),
    transports: buildTransports(readInboxConfig(), channexClient),
    channex: channexClient ? { client: channexClient, channels: new SupabaseChannelStore(db) } : null,
  };
}

/**
 * Send et svar i en samtale fra serverkode. Sjekk at brukeren har tilgang
 * til samtalen før du kaller denne (route-handleren gjør det via RLS).
 */
export async function sendMessage(
  conversationId: string,
  text: string,
  opts: { organizationId?: string; userId?: string | null; senderType?: "user" | "ai" } = {},
): Promise<SentMessage> {
  return send(createInboxDeps(), conversationId, text, opts);
}
