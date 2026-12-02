import { describe, it, expect } from 'vitest';
import { InMemoryLedgerStore, captureScreenshot, captureClipboard, importEntry, hashContent } from '../src/core/index.js';

describe('capture API', () => {
  it('captures a screenshot with timestamp, source, and hash', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureScreenshot(store, { content: 'data:image/png;base64,AAAA', sourceApp: 'browser', sourceUrl: 'https://example.com', sourceTitle: 'Example', tags: ['web'] });
    expect(e.kind).toBe('screenshot');
    expect(e.provenance.captureMethod).toBe('screenshot');
    expect(e.provenance.sourceApp).toBe('browser');
    expect(e.provenance.sourceUrl).toBe('https://example.com');
    expect(e.provenance.hash).toBe(hashContent('data:image/png;base64,AAAA'));
    expect(e.provenance.timestamp).toBeTruthy();
    expect(e.id).toBeTruthy();
    expect(await store.getEntry(e.id)).toBeDefined();
  });

  it('captures clipboard text', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureClipboard(store, { content: 'hello clipboard', sourceApp: 'editor' });
    expect(e.kind).toBe('clipboard');
    expect(e.provenance.captureMethod).toBe('clipboard');
    expect(e.provenance.hash).toBe(hashContent('hello clipboard'));
  });

  it('imports an entry with import method', async () => {
    const store = new InMemoryLedgerStore();
    const e = await importEntry(store, 'imported text', { sourceTitle: 'Note' });
    expect(e.kind).toBe('import');
    expect(e.provenance.captureMethod).toBe('import');
    expect(e.provenance.sourceTitle).toBe('Note');
  });

  it('uses provided timestamp and tags', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureClipboard(store, { content: 'x', timestamp: '2026-01-01T00:00:00.000Z', tags: ['a','b'] });
    expect(e.provenance.timestamp).toBe('2026-01-01T00:00:00.000Z');
    expect(e.provenance.tags).toEqual(['a','b']);
  });

  it('hashes are stable and content-sensitive', () => {
    expect(hashContent('abc')).toBe(hashContent('abc'));
    expect(hashContent('abc')).not.toBe(hashContent('abd'));
  });
});
