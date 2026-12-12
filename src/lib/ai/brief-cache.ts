/**
 * Morgenbrief: lagres per organisasjon per dag og lages maks én gang per dag.
 * «Oppdater» (refresh) lager en ny, og teller som et vanlig AI-kall mot kvoten.
 */
export type StoredBrief = { text: string; generatedAt: string; example?: boolean };

export interface BriefStore {
  get(orgKey: string, day: string): Promise<StoredBrief | null>;
  put(orgKey: string, day: string, brief: StoredBrief): Promise<void>;
}

/** Dagens dato (YYYY-MM-DD) i organisasjonens tidssone. */
export function briefDay(now: Date = new Date(), timeZone = "Europe/Oslo"): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export class MemoryBriefStore implements BriefStore {
  private map = new Map<string, StoredBrief>();
  async get(orgKey: string, day: string) {
    return this.map.get(`${orgKey}|${day}`) ?? null;
  }
  async put(orgKey: string, day: string, brief: StoredBrief) {
    // Behold bare siste dager.
    if (this.map.size > 500) this.map.clear();
    this.map.set(`${orgKey}|${day}`, brief);
  }
}

const g = globalThis as unknown as { __aiBriefStore?: MemoryBriefStore };
export function memoryBriefStore(): MemoryBriefStore {
  return (g.__aiBriefStore ??= new MemoryBriefStore());
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseDb = { from: (table: string) => any };

/** Tabell ai_briefs (migrasjon 20261213090000_inbox_ai.sql). */
export class SupabaseBriefStore implements BriefStore {
  constructor(private db: LooseDb) {}
  async get(orgId: string, day: string) {
    const { data, error } = await this.db.from("ai_briefs").select("body, generated_at").eq("organization_id", orgId).eq("day", day).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { text: data.body as string, generatedAt: data.generated_at as string } : null;
  }
  async put(orgId: string, day: string, brief: StoredBrief) {
    const { error } = await this.db
      .from("ai_briefs")
      .upsert({ organization_id: orgId, day, body: brief.text, generated_at: brief.generatedAt }, { onConflict: "organization_id,day" });
    if (error) throw new Error(error.message);
  }
}

const inflight = new Map<string, Promise<StoredBrief>>();

/**
 * Returnerer dagens lagrede brief, eller lager den (én gang, også ved samtidige kall).
 * Feiler lageret, brukes minnet, slik at briefen uansett ikke lages på nytt ved hver sidelasting.
 */
export async function getOrCreateBrief(opts: {
  store: BriefStore;
  orgKey: string;
  day: string;
  refresh?: boolean;
  generate: () => Promise<string>;
  now?: () => Date;
  onStoreError?: (err: unknown) => void;
}): Promise<StoredBrief & { cached: boolean }> {
  const key = `${opts.orgKey}|${opts.day}`;
  const fallback = memoryBriefStore();
  if (!opts.refresh) {
    let existing: StoredBrief | null = null;
    try {
      existing = await opts.store.get(opts.orgKey, opts.day);
    } catch (err) {
      opts.onStoreError?.(err);
      existing = await fallback.get(opts.orgKey, opts.day);
    }
    if (existing) return { ...existing, cached: true };
    const running = inflight.get(key);
    if (running) return { ...(await running), cached: true };
  }
  const job = (async () => {
    const text = await opts.generate();
    const brief: StoredBrief = { text, generatedAt: (opts.now?.() ?? new Date()).toISOString() };
    try {
      await opts.store.put(opts.orgKey, opts.day, brief);
    } catch (err) {
      opts.onStoreError?.(err);
      await fallback.put(opts.orgKey, opts.day, brief);
    }
    return brief;
  })();
  inflight.set(key, job);
  try {
    return { ...(await job), cached: false };
  } finally {
    inflight.delete(key);
  }
}
