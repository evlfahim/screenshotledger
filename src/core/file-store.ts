import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { LedgerEntry, TaskLink, QueryFilter } from './types.js';
import type { LedgerStore } from './store.js';

/** JSON-file-backed LedgerStore for Node/CLI use. */
export class FileLedgerStore implements LedgerStore {
  private entries: Map<string, LedgerEntry>;
  private links: Map<string, TaskLink>;

  private constructor(private filePath: string, entries: LedgerEntry[], links: TaskLink[]) {
    this.entries = new Map(entries.map(e => [e.id, e]));
    this.links = new Map(links.map(l => [l.id, l]));
  }

  static async open(filePath: string): Promise<FileLedgerStore> {
    let entries: LedgerEntry[] = [];
    let links: TaskLink[] = [];
    try {
      const raw = await readFile(filePath, 'utf8');
      const data = JSON.parse(raw);
      entries = data.entries ?? [];
      links = data.links ?? [];
    } catch (err: any) {
      if (err?.code !== 'ENOENT') throw err;
    }
    return new FileLedgerStore(filePath, entries, links);
  }

  private async persist(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const data = { version: 1, entries: [...this.entries.values()], links: [...this.links.values()] };
    await writeFile(this.filePath, JSON.stringify(data, null, 2));
  }

  async addEntry(entry: LedgerEntry): Promise<LedgerEntry> {
    if (this.entries.has(entry.id)) throw new Error(`Entry already exists: ${entry.id}`);
    this.entries.set(entry.id, structuredClone(entry));
    await this.persist();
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
      if (filter.tags && filter.tags.length) all = all.filter(e => filter.tags!.every(t => e.provenance.tags.includes(t)));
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
      ...existing, ...patch, id: existing.id, createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      provenance: patch.provenance ? { ...existing.provenance, ...patch.provenance } : existing.provenance,
    };
    this.entries.set(id, updated);
    await this.persist();
    return structuredClone(updated);
  }

  async deleteEntry(id: string): Promise<boolean> {
    const existed = this.entries.delete(id);
    for (const [lid, link] of [...this.links]) if (link.entryId === id) this.links.delete(lid);
    if (existed) await this.persist();
    return existed;
  }

  async addLink(link: TaskLink): Promise<TaskLink> {
    if (this.links.has(link.id)) throw new Error(`Link already exists: ${link.id}`);
    if (!this.entries.has(link.entryId)) throw new Error(`Entry not found: ${link.entryId}`);
    this.links.set(link.id, structuredClone(link));
    await this.persist();
    return structuredClone(link);
  }

  async getLinksForEntry(entryId: string): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()].filter(l => l.entryId === entryId));
  }

  async getLinksForTarget(targetId: string, targetType?: TaskLink['targetType']): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()].filter(l => l.targetId === targetId && (!targetType || l.targetType === targetType)));
  }

  async deleteLink(id: string): Promise<boolean> {
    const existed = this.links.delete(id);
    if (existed) await this.persist();
    return existed;
  }

  async listLinks(): Promise<TaskLink[]> {
    return structuredClone([...this.links.values()]);
  }
}
