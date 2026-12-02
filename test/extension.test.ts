import { describe, it, expect, beforeEach } from 'vitest';
import { ChromeStorageLedgerStore } from '../extension/store.js';

function makeChromeMock() {
  const data = new Map<string, unknown>();
  return {
    storage: {
      local: {
        async get(keys: string[] | string) {
          const arr = Array.isArray(keys) ? keys : [keys];
          const out: Record<string, unknown> = {};
          for (const k of arr) if (data.has(k)) out[k] = data.get(k);
          return out;
        },
        async set(obj: Record<string, unknown>) {
          for (const [k, v] of Object.entries(obj)) data.set(k, v);
        },
      },
    },
    _data: data,
  };
}

describe('ChromeStorageLedgerStore', () => {
  beforeEach(() => {
    (globalThis as any).chrome = makeChromeMock();
  });

  it('adds, lists, and deletes entries', async () => {
    const store = new ChromeStorageLedgerStore();
    const entry = {
      id: 'e1', kind: 'clipboard' as const, content: 'hello',
      provenance: { timestamp: '2026-01-01T00:00:00.000Z', captureMethod: 'clipboard' as const, hash: 'x', tags: [] },
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    };
    await store.addEntry(entry);
    expect((await store.listEntries()).length).toBe(1);
    await store.deleteEntry('e1');
    expect((await store.listEntries()).length).toBe(0);
  });

  it('persists across instances via chrome.storage.local', async () => {
    const s1 = new ChromeStorageLedgerStore();
    await s1.addEntry({
      id: 'e2', kind: 'screenshot', content: 'shot',
      provenance: { timestamp: '2026-01-01T00:00:00.000Z', captureMethod: 'screenshot', hash: 'x', tags: [] },
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const s2 = new ChromeStorageLedgerStore();
    expect((await s2.listEntries()).length).toBe(1);
  });
});
