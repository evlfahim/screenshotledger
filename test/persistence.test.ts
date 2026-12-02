import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalStorageLedgerStore, InMemoryLedgerStore } from '../src/core/index.js';
import { FileLedgerStore } from '../src/core/file-store.js';
import type { LedgerEntry } from '../src/core/index.js';

function entry(id: string, ts = '2026-12-02T10:00:00.000Z'): LedgerEntry {
  return {
    id, kind: 'clipboard', content: `content-${id}`,
    provenance: { timestamp: ts, captureMethod: 'clipboard', hash: 'h', tags: ['t'] },
    createdAt: ts, updatedAt: ts,
  };
}

function makeLocalStorageMock() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => { data.set(k, String(v)); },
    removeItem: (k: string) => { data.delete(k); },
    clear: () => data.clear(),
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    _data: data,
  };
}

describe('LocalStorageLedgerStore persistence', () => {
  let mock: ReturnType<typeof makeLocalStorageMock>;
  beforeEach(() => {
    mock = makeLocalStorageMock();
    (globalThis as any).localStorage = mock;
  });
  afterEach(() => { delete (globalThis as any).localStorage; });

  it('persists entries and links across instances', async () => {
    const s1 = new LocalStorageLedgerStore();
    await s1.addEntry(entry('e1'));
    await s1.addLink({ id: 'l1', entryId: 'e1', targetId: 'task-1', targetType: 'task', createdAt: '2026-12-02T10:00:00.000Z' });
    const s2 = new LocalStorageLedgerStore();
    expect((await s2.getEntry('e1'))?.content).toBe('content-e1');
    expect((await s2.getLinksForEntry('e1')).map(l => l.id)).toEqual(['l1']);
  });

  it('survives corrupted storage by falling back to empty', async () => {
    mock.setItem('screenshotledger:entries', 'not-json{');
    const s = new LocalStorageLedgerStore();
    expect(await s.listEntries()).toEqual([]);
  });

  it('persists updates and deletes', async () => {
    const s1 = new LocalStorageLedgerStore();
    await s1.addEntry(entry('e1'));
    await s1.updateEntry('e1', { content: 'updated' });
    await s1.deleteEntry('e1');
    const s2 = new LocalStorageLedgerStore();
    expect(await s2.getEntry('e1')).toBeUndefined();
  });
});

describe('FileLedgerStore persistence', () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'sl-persist-')); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  it('round-trips entries and links through a JSON file', async () => {
    const file = join(dir, 'ledger.json');
    const s1 = await FileLedgerStore.open(file);
    await s1.addEntry(entry('e1'));
    await s1.addLink({ id: 'l1', entryId: 'e1', targetId: 'note-1', targetType: 'note', createdAt: '2026-12-02T10:00:00.000Z' });
    const s2 = await FileLedgerStore.open(file);
    expect((await s2.getEntry('e1'))?.content).toBe('content-e1');
    expect((await s2.getLinksForTarget('note-1', 'note')).map(l => l.id)).toEqual(['l1']);
  });

  it('creates the file and parent directory on first write', async () => {
    const file = join(dir, 'nested', 'ledger.json');
    const s = await FileLedgerStore.open(file);
    await s.addEntry(entry('e1'));
    const s2 = await FileLedgerStore.open(file);
    expect((await s2.listEntries()).length).toBe(1);
  });
});

describe('Offline behavior', () => {
  it('core has no network dependency: no fetch/XHR/http imports in src/core', async () => {
    const { readFile } = await import('node:fs/promises');
    const { readdir } = await import('node:fs/promises');
    const files = await readdir('src/core');
    for (const f of files) {
      const src = await readFile(`src/core/${f}`, 'utf8');
      expect(src).not.toMatch(/\bfetch\s*\(/);
      expect(src).not.toMatch(/XMLHttpRequest/);
      expect(src).not.toMatch(/from\s+['"]node:http/);
    }
  });

  it('InMemoryLedgerStore works without any storage backend', async () => {
    const s = new InMemoryLedgerStore();
    await s.addEntry(entry('e1'));
    expect((await s.listEntries()).length).toBe(1);
  });
});
