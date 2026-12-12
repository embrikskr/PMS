import { newToken } from "./defaults";
import type { Guidebook, GuidebookInput, GuidebookStore } from "./types";

export class MemoryGuidebookStore implements GuidebookStore {
  constructor(public books: Guidebook[] = []) {}
  async list() {
    return [...this.books];
  }
  async getByProperty(propertyId: string) {
    return this.books.find((g) => g.propertyId === propertyId) ?? null;
  }
  getByToken(token: string) {
    return this.books.find((g) => g.shareToken === token) ?? null;
  }
  async save(input: GuidebookInput) {
    const now = new Date().toISOString();
    const existing = this.books.find((g) => (input.id && g.id === input.id) || g.propertyId === input.propertyId);
    if (existing) {
      Object.assign(existing, input, { id: existing.id, updatedAt: now });
      return existing;
    }
    const g: Guidebook = { ...input, id: `gb_${newToken().slice(0, 8)}`, shareToken: newToken(), viewCount: 0, updatedAt: now };
    this.books.push(g);
    return g;
  }
  async regenerateToken(id: string) {
    const g = this.books.find((x) => x.id === id);
    if (!g) throw new Error("Fant ikke guiden");
    g.shareToken = newToken();
    g.updatedAt = new Date().toISOString();
    return g;
  }
}
