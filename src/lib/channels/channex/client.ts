/**
 * Tynn HTTP-klient mot Channex API v1.
 *
 * Bekreftet i docs.channex.io (des. 2026): header `user-api-key`,
 * staging-URL https://staging.channex.io/api/v1.
 * Produksjons-URL (https://app.channex.io/api/v1) er IKKE bekreftet i
 * dokumentasjonen – sjekk før vi går live.
 */

export const CHANNEX_STAGING_URL = "https://staging.channex.io/api/v1";
export const CHANNEX_PRODUCTION_URL = "https://app.channex.io/api/v1";

/** Maks antall verdier per ARI-forespørsel (vår egen grense; Channex oppgir ingen). */
export const ARI_CHUNK_SIZE = 1000;

export class ChannexApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`Channex API-feil ${status}: ${typeof body === "string" ? body : JSON.stringify(body)}`);
    this.name = "ChannexApiError";
  }
}

export interface ChannexClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface AriResult {
  accepted: number;
  warnings: string[];
}

export interface ChannexResource<A = Record<string, unknown>> {
  id: string;
  type: string;
  attributes: A;
}

export interface ChannexListResponse<A = Record<string, unknown>> {
  data: ChannexResource<A>[];
  meta?: { total?: number; page?: number; limit?: number; warnings?: unknown[] };
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class ChannexClient {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(opts: ChannexClientOptions) {
    if (!opts.apiKey) throw new Error("Channex: mangler API-nøkkel");
    this.apiKey = opts.apiKey;
    this.baseUrl = (opts.baseUrl ?? CHANNEX_STAGING_URL).replace(/\/+$/, "");
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.sleep = opts.sleep ?? defaultSleep;
    this.timeoutMs = opts.timeoutMs ?? 15_000;
    this.maxRetries = opts.maxRetries ?? 3;
  }

  async updateAvailability(values: Record<string, unknown>[]): Promise<AriResult> {
    return this.postAri("/availability", values);
  }

  async updateRestrictions(values: Record<string, unknown>[]): Promise<AriResult> {
    return this.postAri("/restrictions", values);
  }

  async getBookingRevisionsFeed(
    opts: { propertyId?: string; page?: number } = {},
  ): Promise<ChannexListResponse> {
    const params = new URLSearchParams();
    if (opts.propertyId) params.set("filter[property_id]", opts.propertyId);
    if (opts.page) params.set("pagination[page]", String(opts.page));
    const qs = params.toString();
    return (await this.request("GET", `/booking_revisions/feed${qs ? `?${qs}` : ""}`)) as ChannexListResponse;
  }

  async getBookingRevision(id: string): Promise<{ data: ChannexResource }> {
    return (await this.request("GET", `/booking_revisions/${encodeURIComponent(id)}`)) as {
      data: ChannexResource;
    };
  }

  async ackBookingRevision(id: string): Promise<void> {
    await this.request("POST", `/booking_revisions/${encodeURIComponent(id)}/ack`);
  }

  /** Meldingstråder (Airbnb, Booking.com, Expedia) for en eiendom, nyeste først. */
  async listMessageThreads(opts: { propertyId?: string; page?: number } = {}): Promise<ChannexListResponse> {
    const params = new URLSearchParams();
    if (opts.propertyId) params.set("filter[property_id]", opts.propertyId);
    if (opts.page) params.set("pagination[page]", String(opts.page));
    const qs = params.toString();
    return (await this.request("GET", `/message_threads${qs ? `?${qs}` : ""}`)) as ChannexListResponse;
  }

  async getMessageThread(id: string): Promise<{ data: ChannexResource }> {
    return (await this.request("GET", `/message_threads/${encodeURIComponent(id)}`)) as { data: ChannexResource };
  }

  async listThreadMessages(threadId: string): Promise<ChannexListResponse> {
    return (await this.request(
      "GET",
      `/message_threads/${encodeURIComponent(threadId)}/messages`,
    )) as ChannexListResponse;
  }

  async sendThreadMessage(threadId: string, text: string): Promise<{ data: ChannexResource }> {
    return (await this.request("POST", `/message_threads/${encodeURIComponent(threadId)}/messages`, {
      message: { message: text },
    })) as { data: ChannexResource };
  }

  private async postAri(path: string, values: Record<string, unknown>[]): Promise<AriResult> {
    let accepted = 0;
    const warnings: string[] = [];
    for (let i = 0; i < values.length; i += ARI_CHUNK_SIZE) {
      const chunk = values.slice(i, i + ARI_CHUNK_SIZE);
      const res = (await this.request("POST", path, { values: chunk })) as {
        meta?: { warnings?: unknown[] };
      } | null;
      const w = res?.meta?.warnings ?? [];
      for (const x of w) warnings.push(typeof x === "string" ? x : JSON.stringify(x));
      accepted += chunk.length - w.length;
    }
    return { accepted: Math.max(0, accepted), warnings };
  }

  private async request(method: string, path: string, body?: unknown): Promise<unknown> {
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let res: Response;
      try {
        res = await this.fetchImpl(`${this.baseUrl}${path}`, {
          method,
          headers: {
            "user-api-key": this.apiKey,
            "content-type": "application/json",
            accept: "application/json",
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
      } catch (err) {
        clearTimeout(timer);
        if (attempt < this.maxRetries) {
          await this.sleep(backoff(attempt++));
          continue;
        }
        throw err;
      }
      clearTimeout(timer);

      const text = await res.text();
      let parsed: unknown = text;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        /* ikke JSON */
      }
      if (res.ok) return parsed;
      if ((res.status === 429 || res.status >= 500) && attempt < this.maxRetries) {
        const retryAfter = Number(res.headers.get("retry-after"));
        await this.sleep(retryAfter > 0 ? retryAfter * 1000 : backoff(attempt));
        attempt++;
        continue;
      }
      throw new ChannexApiError(res.status, parsed);
    }
  }
}

function backoff(attempt: number): number {
  return 500 * 2 ** attempt;
}
