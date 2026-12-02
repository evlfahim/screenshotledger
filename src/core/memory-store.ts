import type { LedgerEntry, TaskLink, QueryFilter } from './types.js';
import type { LedgerStore } from './store.js';

export class InMemoryLedgerStore implements LedgerStore {
  private entries = new Map<string, LedgerEntry>();
  private links = new Map<string, TaskLink>();

  async addEntry(entry: LedgerEntry): Promise<LedgerEntry> {
    if (this.entries.has(entry.id)) throw new Error(`Entry already exists: ${entry.id}`);
    this.entries.set(entry.id, structuredClone(entry));
    return structuredClone(entry);
  }

  async getEntry(id: string): Promise<LedgerEntry | undefined> {
    const e = this.entries.get(id);
    return e ? structuredClone(e) : undefined;
  }

  async listEntries(filter?: QueryFilter): Promise<LedgerEntry[]> {
    let all = [...this.entries.values()];
    if (filter) {
      if (filter.query) {
        const q = filter.query.toLowerCase();
        all = all.filter(e =>
          e.content.toLowerCase().includes(q) ||
          (e.provenance.sourceTitle ?? '').toLowerCase().includes(q) ||
          (e.provenance.sourceUrl ?? '').toLowerCase().includes(q) ||
          (e.provenance.sourceApp ?? '').toLowerCase().includes(q)
        );
      }
      if (filter.tags && filter.tags.length) {
        all = all.filter(e => filter.tags!.every(t => e.provenance.tags.includes(t)));
      }
      if (filter.kind) all = all.filter(e => e.kind === filter.kind);
      if (filter.captureMethod) all = all.filter(e => e.provenance.captureMethod === filter.captureMethod);
      if (filter.from) all = all.filter(e => e.provenance.timestamp >= filter.from!);
      if (filter.to) all = all.filter(e => e.provenance.timestamp <= filter.to!);
    }
    return structuredClone(all.sort((a, b) => a.provenance.timestamp.localeCompare(b.provenance.timestamp)));
  }

  async updateEntry(id: string, patch: Partial<Omit<LedgerEntry, 'id' | 'createdAt'>>): Promise<LedgerEntry> {
    const existing = this.entries.get(id);
    if (!existing) throw new Error(`Entry not found: ${id}`);
    const updated: LedgerEntry = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      provenance: patch.provenance ? { ...existing.provenance, ...patch.provenance } : existing.provenance,
    };
    this.entries.set(id, updated);
    return structuredClone(updated);
  }

  async deleteEntry(id: string): Promise<boolean> {
    const existed = this.entries.delete(id);
    for (const [lid, link] of [...this.links]) {
      if (link.entryId === id) this.links.delete(lid);
    }
    return existed;
  }

  async addLink(link: TaskLink): Promise<TaskLink> {
    if (this.links.has(link.id)) throw new Error(`Link already exists: ${link.id}`);
    if (!this.entries.has(link.entryId)) throw new Error(`Entry not found: ${link.entryId}`);
    this.links.set(link.id, structuredClone(link));
    return structuredClone(link);
  }

  async getLinksForEntry(entryId: string): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()].filter(l => l.entryId === entryId));
  }

  async getLinksForTarget(targetId: string, targetType?: TaskLink['targetType']): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()].filter(l => l.targetId === targetId && (!targetType || l.targetType === targetType)));
  }

  async deleteLink(id: string): Promise<boolean> {
    return this.links.delete(id);
  }

  async listLinks(): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()]);
  }
}
