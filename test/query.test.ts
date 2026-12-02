import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryLedgerStore } from '../src/core/memory-store.js';
import { captureClipboard, captureScreenshot } from '../src/core/capture.js';
import { linkEntryToTask } from '../src/core/linkage.js';
import { timeline, search, filterEntries, tagCounts, entriesForTarget } from '../src/core/query.js';

let store: InMemoryLedgerStore;
beforeEach(async () => {
  store = new InMemoryLedgerStore();
  await captureClipboard(store, { content: 'hello world', sourceApp: 'browser', sourceTitle: 'Example', tags: ['web', 'docs'], timestamp: '2026-01-01T10:00:00Z' });
  await captureScreenshot(store, { content: 'data:image/png;base64,AAA', sourceApp: 'browser', sourceUrl: 'https://example.com', tags: ['web'], timestamp: '2026-01-02T10:00:00Z' });
  await captureClipboard(store, { content: 'second note', sourceApp: 'editor', tags: ['docs'], timestamp: '2026-01-03T10:00:00Z' });
});

describe('timeline', () => {
  it('returns entries sorted by timestamp desc (newest-first) by default', async () => {
    const t = await timeline(store);
    expect(t.map(e => e.content)).toEqual(['second note', 'data:image/png;base64,AAA', 'hello world']);
  });
  it('supports asc order', async () => {
    const t = await timeline(store, { order: 'asc' });
    expect(t.map(e => e.content)).toEqual(['hello world', 'data:image/png;base64,AAA', 'second note']);
  });
  it('supports desc order and limit', async () => {
    const t = await timeline(store, { order: 'desc', limit: 2 });
    expect(t.map(e => e.content)).toEqual(['second note', 'data:image/png;base64,AAA']);
  });
  it('filters by kind and tags', async () => {
    expect((await timeline(store, { kind: 'screenshot' })).length).toBe(1);
    expect((await timeline(store, { tags: ['docs'] })).length).toBe(2);
  });
});

describe('search', () => {
  it('matches content, title, url, app, tags', async () => {
    expect((await search(store, 'hello')).length).toBe(1);
    expect((await search(store, 'example.com')).length).toBe(1);
    expect((await search(store, 'editor')).length).toBe(1);
    expect((await search(store, 'docs')).length).toBe(2);
  });
  it('returns all for empty query', async () => {
    expect((await search(store, '')).length).toBe(3);
  });
});

describe('filterEntries', () => {
  it('filters by date range', async () => {
    const r = await filterEntries(store, { from: '2026-01-02T00:00:00Z', to: '2026-01-02T23:59:59Z' });
    expect(r.length).toBe(1);
  });
});

describe('tagCounts', () => {
  it('counts tags sorted by frequency', async () => {
    const counts = await tagCounts(store);
    expect(counts[0]).toEqual({ tag: 'docs', count: 2 });
    expect(counts.find(c => c.tag === 'web')?.count).toBe(2);
  });
});

describe('entriesForTarget', () => {
  it('returns entries linked to a task', async () => {
    const all = await store.listEntries();
    await linkEntryToTask(store, all[0].id, 'task-1');
    const r = await entriesForTarget(store, 'task-1', 'task');
    expect(r.length).toBe(1);
    expect(r[0].id).toBe(all[0].id);
  });
});
