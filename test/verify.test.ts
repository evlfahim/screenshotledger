import { describe, it, expect } from 'vitest';
import { InMemoryLedgerStore } from '../src/core/memory-store.js';
import { captureScreenshot, captureClipboard } from '../src/core/capture.js';
import { verifyEntry, verifyIntegrity } from '../src/core/verify.js';
import type { LedgerEntry } from '../src/core/types.js';

describe('verify', () => {
  it('passes a freshly captured entry', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureScreenshot(store, { content: 'hello', sourceApp: 'browser' });
    expect(verifyEntry(e)).toEqual([]);
  });

  it('flags missing content', () => {
    const e = { id: 'x', kind: 'import', content: '', provenance: { timestamp: new Date().toISOString(), captureMethod: 'import', hash: 'x', tags: [] }, createdAt: '', updatedAt: '' } as LedgerEntry;
    const problems = verifyEntry(e).map(i => i.problem);
    expect(problems).toContain('missing-content');
  });

  it('flags hash mismatch', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureClipboard(store, { content: 'original' });
    e.content = 'tampered';
    expect(verifyEntry(e).map(i => i.problem)).toContain('hash-mismatch');
  });

  it('flags invalid timestamp', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureScreenshot(store, { content: 'x', timestamp: 'not-a-date' });
    expect(verifyEntry(e).map(i => i.problem)).toContain('missing-timestamp');
  });

  it('verifyIntegrity reports ok and checked count', async () => {
    const store = new InMemoryLedgerStore();
    await captureScreenshot(store, { content: 'a' });
    await captureClipboard(store, { content: 'b' });
    const report = await verifyIntegrity(store);
    expect(report.ok).toBe(true);
    expect(report.checked).toBe(2);
  });

  it('verifyIntegrity reports issues across store', async () => {
    const store = new InMemoryLedgerStore();
    const e = await captureScreenshot(store, { content: 'a' });
    await store.updateEntry(e.id, { content: 'changed' });
    const report = await verifyIntegrity(store);
    expect(report.ok).toBe(false);
    expect(report.issues.some(i => i.entryId === e.id && i.problem === 'hash-mismatch')).toBe(true);
  });
});
