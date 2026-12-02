import type { LedgerEntry, TaskLink, QueryFilter } from './types.js';
import type { LedgerStore } from './store.js';

const PREFIX = 'screenshotledger:';

function getStorage(): Storage | undefined {
  const g = globalThis as any;
  try { return g.localStorage; } catch { return undefined; }
}

function load<T>(key: string, fallback: T): T {
  const s = getStorage();
  if (!s) return fallback;
  try {
    const raw = s.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

function save(key: string, value: unknown): void {
  const s = getStorage();
  if (!s) return;
  try { s.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* quota */ }
}

export class LocalStorageLedgerStore implements LedgerStore {
  private entries: Map<string, LedgerEntry>;
  private links: Map<string, TaskLink>;

  constructor() {
    const e = load<LedgerEntry[]>('entries', []);
    const l = load<TaskLink[]>('links', []);
    this.entries = new Map(e.map(x => [x.id, x]));
    this.links = new Map(l.map(x => [x.id, x]));
  }

  private persist(): void {
    save('entries', [...this.entries.values()]);
    save('links', [...this.links.values()]);
  }

  async addEntry(entry: LedgerEntry): Promise<LedgerEntry> {
    if (this.entries.has(entry.id)) throw new Error(`Entry already exists: ${entry.id}`);
    this.entries.set(entry.id, structuredClone(entry));
    this.persist();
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
          (e.provenance.sourceApp ?? '').toLowerCase().includes(q));
      }
      if (filter.tags && filter.tags.length) all = all.filter(e => filter.tags!.every(t => e.provenance.tags.includes(t)));
      if (filter.kind) all = all.filter(e => e.kind === filter.kind);
      if (filter.captureMethod) all = all.filter(e => e.provenance.captureMethod === filter.captureMethod);
      if (filter.from) all = all.filter(e => e.provenance.timestamp >= filter.from!);
      if (filter.to) all = all.filter(e => e.provenance.timestamp <= filter.to!);
    }
    return all.sort((a, b) => a.provenance.timestamp.localeCompare(b.provenance.timestamp)).map(e => structuredClone(e));
  }

  async updateEntry(id: string, patch: Partial<Omit<LedgerEntry, 'id' | 'createdAt'>>): Promise<LedgerEntry> {
    const e = this.entries.get(id);
    if (!e) throw new Error(`Entry not found: ${id}`);
    const next = { ...e, ...patch, id: e.id, createdAt: e.createdAt, updatedAt: new Date().toISOString() };
    this.entries.set(id, next);
    this.persist();
    return structuredClone(next);
  }

  async deleteEntry(id: string): Promise<boolean> {
    const existed = this.entries.delete(id);
    for (const [lid, l] of [...this.links]) if (l.entryId === id) this.links.delete(lid);
    if (existed) this.persist();
    return existed;
  }

  async addLink(link: TaskLink): Promise<TaskLink> {
    if (this.links.has(link.id)) throw new Error(`Link already exists: ${link.id}`);
    this.links.set(link.id, structuredClone(link));
    this.persist();
    return structuredClone(link);
  }

  async getLinksForEntry(entryId: string): Promise<TaskLink[]> {
    return [...this.links.values()].filter(l => l.entryId === entryId).map(l => structuredClone(l));
  }

  async getLinksForTarget(targetId: string, targetType?: TaskLink['targetType']): Promise<TaskLink[]> {
    return [...this.links.values()].filter(l => l.targetId === targetId && (!targetType || l.targetType === targetType)).map(l => structuredClone(l));
  }

  async deleteLink(id: string): Promise<boolean> {
    const existed = this.links.delete(id);
    if (existed) this.persist();
    return existed;
  }

  async listLinks(): Promise<TaskLink[]> {
    return [...this.links.values()].map(l => structuredClone(l));
  }
}
