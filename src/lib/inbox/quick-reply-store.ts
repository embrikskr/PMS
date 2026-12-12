import { DEFAULT_QUICK_REPLIES, type QuickReply, type QuickReplyInput } from "./quick-replies";

/** Lagring av hurtigsvar for én organisasjon. */
export interface QuickReplyStore {
  list(): Promise<QuickReply[]>;
  create(input: QuickReplyInput): Promise<QuickReply>;
  update(id: string, patch: QuickReplyInput): Promise<QuickReply | null>;
  remove(id: string): Promise<void>;
  /** Ny rekkefølge: alle ID-ene i ønsket rekkefølge. */
  reorder(ids: string[]): Promise<void>;
}

type MemState = Map<string, QuickReply[]>;
const g = globalThis as unknown as { __quickReplies?: MemState; __quickReplySeq?: number };

/** I minnet (demomodus og tester). Nye organisasjoner får standardsettet. */
export class MemoryQuickReplyStore implements QuickReplyStore {
  constructor(
    private orgKey: string,
    private state: MemState = (g.__quickReplies ??= new Map()),
  ) {}

  private rows(): QuickReply[] {
    let rows = this.state.get(this.orgKey);
    if (!rows) {
      rows = DEFAULT_QUICK_REPLIES.map((r, i) => ({ id: this.nextId(), title: r.title, body: r.body, language: r.language ?? null, position: i }));
      this.state.set(this.orgKey, rows);
    }
    return rows;
  }
  private nextId() {
    g.__quickReplySeq = (g.__quickReplySeq ?? 0) + 1;
    return `qr-${g.__quickReplySeq}`;
  }

  async list() {
    return [...this.rows()].sort((a, b) => a.position - b.position).map((r) => ({ ...r }));
  }
  async create(input: QuickReplyInput) {
    const rows = this.rows();
    const row: QuickReply = { id: this.nextId(), title: input.title, body: input.body, language: input.language ?? null, position: rows.reduce((m, r) => Math.max(m, r.position + 1), 0) };
    rows.push(row);
    return { ...row };
  }
  async update(id: string, patch: QuickReplyInput) {
    const row = this.rows().find((r) => r.id === id);
    if (!row) return null;
    Object.assign(row, { title: patch.title, body: patch.body, language: patch.language ?? null });
    return { ...row };
  }
  async remove(id: string) {
    const rows = this.rows();
    const i = rows.findIndex((r) => r.id === id);
    if (i >= 0) rows.splice(i, 1);
  }
  async reorder(ids: string[]) {
    const rows = this.rows();
    ids.forEach((id, i) => {
      const r = rows.find((x) => x.id === id);
      if (r) r.position = i;
    });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseDb = { from: (table: string) => any };
type Row = { id: string; title: string; body: string; language: string | null; position: number };
const COLS = "id, title, body, language, position";
const map = (r: Row): QuickReply => ({ id: r.id, title: r.title, body: r.body, language: r.language, position: r.position });

/** Tabell quick_replies (migrasjon 20261213090000_inbox_ai.sql). RLS: medlemmer leser, ledere endrer. */
export class SupabaseQuickReplyStore implements QuickReplyStore {
  constructor(
    private db: LooseDb,
    private orgId: string,
  ) {}

  async list() {
    const { data, error } = await this.db.from("quick_replies").select(COLS).eq("organization_id", this.orgId).order("position").order("created_at");
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(map);
  }
  async create(input: QuickReplyInput) {
    const last = await this.db.from("quick_replies").select("position").eq("organization_id", this.orgId).order("position", { ascending: false }).limit(1).maybeSingle();
    const position = ((last.data as { position?: number } | null)?.position ?? -1) + 1;
    const { data, error } = await this.db
      .from("quick_replies")
      .insert({ organization_id: this.orgId, title: input.title, body: input.body, language: input.language ?? null, position })
      .select(COLS)
      .single();
    if (error) throw new Error(error.message);
    return map(data as Row);
  }
  async update(id: string, patch: QuickReplyInput) {
    const { data, error } = await this.db
      .from("quick_replies")
      .update({ title: patch.title, body: patch.body, language: patch.language ?? null })
      .eq("organization_id", this.orgId)
      .eq("id", id)
      .select(COLS)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? map(data as Row) : null;
  }
  async remove(id: string) {
    const { error } = await this.db.from("quick_replies").delete().eq("organization_id", this.orgId).eq("id", id);
    if (error) throw new Error(error.message);
  }
  async reorder(ids: string[]) {
    for (const [i, id] of ids.entries()) {
      const { error } = await this.db.from("quick_replies").update({ position: i }).eq("organization_id", this.orgId).eq("id", id);
      if (error) throw new Error(error.message);
    }
  }
}
