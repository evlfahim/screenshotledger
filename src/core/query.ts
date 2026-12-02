import type { LedgerEntry, QueryFilter, TaskLink } from './types.js';
import type { LedgerStore } from './store.js';

export interface TimelineOptions {
  from?: string;
  to?: string;
  kind?: LedgerEntry['kind'];
  captureMethod?: LedgerEntry['provenance']['captureMethod'];
  tags?: string[];
  query?: string;
  limit?: number;
  order?: 'asc' | 'desc';
}

/** Timeline: entries sorted by timestamp, newest-first by default (order: 'desc'), with optional filters. */
export async function timeline(store: LedgerStore, opts: TimelineOptions = {}): Promise<LedgerEntry[]> {
  const filter: QueryFilter = {
    query: opts.query,
    tags: opts.tags,
    kind: opts.kind,
    captureMethod: opts.captureMethod,
    from: opts.from,
    to: opts.to,
  };
  const entries = await store.listEntries(filter);
  const sorted = [...entries].sort((a, b) => a.provenance.timestamp.localeCompare(b.provenance.timestamp));
  if (opts.order !== 'asc') sorted.reverse();
  return opts.limit ? sorted.slice(0, opts.limit) : sorted;
}

/** Full-text search across content, title, URL, app, and tags. */
export async function search(store: LedgerStore, query: string, opts: Omit<TimelineOptions, 'query'> = {}): Promise<LedgerEntry[]> {
  if (!query.trim()) return timeline(store, opts);
  const q = query.toLowerCase();
  const all = await store.listEntries({ ...opts, query: undefined });
  const hits = all.filter(e =>
    e.content.toLowerCase().includes(q) ||
    (e.provenance.sourceTitle ?? '').toLowerCase().includes(q) ||
    (e.provenance.sourceUrl ?? '').toLowerCase().includes(q) ||
    (e.provenance.sourceApp ?? '').toLowerCase().includes(q) ||
    e.provenance.tags.some(t => t.toLowerCase().includes(q))
  );
  const sorted = [...hits].sort((a, b) => a.provenance.timestamp.localeCompare(b.provenance.timestamp));
  if (opts.order !== 'asc') sorted.reverse();
  return opts.limit ? sorted.slice(0, opts.limit) : sorted;
}

/** Filter entries by kind/capture method/tags/date range. */
export async function filterEntries(store: LedgerStore, filter: QueryFilter): Promise<LedgerEntry[]> {
  return store.listEntries(filter);
}

export interface TagCount { tag: string; count: number; }

/** Aggregate tag counts across the ledger. */
export async function tagCounts(store: LedgerStore): Promise<TagCount[]> {
  const entries = await store.listEntries();
  const counts = new Map<string, number>();
  for (const e of entries) for (const t of e.provenance.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Entries linked to a given note/task target. */
export async function entriesForTarget(store: LedgerStore, targetId: string, targetType?: TaskLink['targetType']): Promise<LedgerEntry[]> {
  const links = await store.getLinksForTarget(targetId, targetType);
  const out: LedgerEntry[] = [];
  for (const l of links) {
    const e = await store.getEntry(l.entryId);
    if (e) out.push(e);
  }
  return out.sort((a, b) => b.provenance.timestamp.localeCompare(a.provenance.timestamp));
}
