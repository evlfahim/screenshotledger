// LedgerStore adapter backed by chrome.storage.local (MV3 service-worker safe).
const PREFIX = 'screenshotledger:';

export class ChromeStorageLedgerStore {
  constructor() {
    this.entries = new Map();
    this.links = new Map();
    this.loaded = false;
  }

  async load() {
    if (this.loaded) return;
    const data = await chrome.storage.local.get([PREFIX + 'entries', PREFIX + 'links']);
    const e = data[PREFIX + 'entries'] ?? [];
    const l = data[PREFIX + 'links'] ?? [];
    this.entries = new Map(e.map(x => [x.id, x]));
    this.links = new Map(l.map(x => [x.id, x]));
    this.loaded = true;
  }

  async persist() {
    await chrome.storage.local.set({
      [PREFIX + 'entries']: [...this.entries.values()],
      [PREFIX + 'links']: [...this.links.values()],
    });
  }

  async addEntry(entry) {
    await this.load();
    if (this.entries.has(entry.id)) throw new Error(`Entry already exists: ${entry.id}`);
    this.entries.set(entry.id, structuredClone(entry));
    await this.persist();
    return structuredClone(entry);
  }

  async getEntry(id) {
    await this.load();
    const e = this.entries.get(id);
    return e ? structuredClone(e) : undefined;
  }

  async listEntries(filter) {
    await this.load();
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
      if (filter.tags && filter.tags.length) all = all.filter(e => filter.tags.every(t => e.provenance.tags.includes(t)));
      if (filter.kind) all = all.filter(e => e.kind === filter.kind);
      if (filter.captureMethod) all = all.filter(e => e.provenance.captureMethod === filter.captureMethod);
      if (filter.from) all = all.filter(e => e.provenance.timestamp >= filter.from);
      if (filter.to) all = all.filter(e => e.provenance.timestamp <= filter.to);
    }
    return all.sort((a, b) => a.provenance.timestamp.localeCompare(b.provenance.timestamp)).map(e => structuredClone(e));
  }

  async updateEntry(id, patch) {
    await this.load();
    const e = this.entries.get(id);
    if (!e) throw new Error(`Entry not found: ${id}`);
    const next = { ...e, ...patch, id: e.id, createdAt: e.createdAt, updatedAt: new Date().toISOString() };
    this.entries.set(id, next);
    await this.persist();
    return structuredClone(next);
  }

  async deleteEntry(id) {
    await this.load();
    const existed = this.entries.delete(id);
    for (const [lid, l] of [...this.links]) if (l.entryId === id) this.links.delete(lid);
    if (existed) await this.persist();
    return existed;
  }

  async addLink(link) {
    await this.load();
    if (this.links.has(link.id)) throw new Error(`Link already exists: ${link.id}`);
    this.links.set(link.id, structuredClone(link));
    await this.persist();
    return structuredClone(link);
  }

  async getLinksForEntry(entryId) {
    await this.load();
    return [...this.links.values()].filter(l => l.entryId === entryId).map(l => structuredClone(l));
  }

  async getLinksForTarget(targetId, targetType) {
    await this.load();
    return [...this.links.values()].filter(l => l.targetId === targetId && (!targetType || l.targetType === targetType)).map(l => structuredClone(l));
  }

  async deleteLink(id) {
    await this.load();
    const existed = this.links.delete(id);
    if (existed) await this.persist();
    return existed;
  }

  async listLinks() {
    await this.load();
    return [...this.links.values()].map(l => structuredClone(l));
  }
}
