import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryLedgerStore } from '../src/core/index.js';
import type { LedgerEntry, TaskLink } from '../src/core/index.js';

function entry(id: string, overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id,
    kind: 'clipboard',
    content: `content-${id}`,
    provenance: {
      timestamp: '2026-12-02T10:00:00.000Z',
      captureMethod: 'clipboard',
      hash: 'abc123',
      tags: ['work'],
      sourceTitle: 'Test',
    },
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    ...overrides,
  };
}

describe('InMemoryLedgerStore', () => {
  let store: InMemoryLedgerStore;
  beforeEach(() => { store = new InMemoryLedgerStore(); });

  it('adds and gets entries', async () => {
    await store.addEntry(entry('e1'));
    expect((await store.getEntry('e1'))?.content).toBe('content-e1');
    expect(await store.getEntry('nope')).toBeUndefined();
  });

  it('rejects duplicate ids', async () => {
    await store.addEntry(entry('e1'));
    await expect(store.addEntry(entry('e1'))).rejects.toThrow('already exists');
  });

  it('lists entries sorted by timestamp and filters', async () => {
    await store.addEntry(entry('a', { provenance: { timestamp: '2026-12-02T12:00:00Z', captureMethod: 'clipboard', hash: 'h', tags: ['x'] } }));
    await store.addEntry(entry('b', { kind: 'screenshot', provenance: { timestamp: '2026-12-02T08:00:00Z', captureMethod: 'screenshot', hash: 'h', tags: ['y'] } }));
    await store.addEntry(entry('c', { content: 'hello world', provenance: { timestamp: '2026-12-02T09:00:00Z', captureMethod: 'clipboard', hash: 'h', tags: ['x'] } }));
    const all = await store.listEntries();
    expect(all.map(e => e.id)).toEqual(['b', 'c', 'a']);
    expect((await store.listEntries({ query: 'hello' })).map(e => e.id)).toEqual(['c']);
    expect((await store.listEntries({ tags: ['x'] })).map(e => e.id)).toEqual(['c', 'a']);
    expect((await store.listEntries({ kind: 'clipboard' })).map(e => e.id)).toEqual(['c', 'a']);
    expect((await store.listEntries({ captureMethod: 'screenshot' })).map(e => e.id)).toEqual(['b']);
    expect((await store.listEntries({ from: '2026-12-02T09:30:00Z' })).map(e => e.id)).toEqual(['a']);
  });

  it('updates entries preserving id/createdAt', async () => {
    await store.addEntry(entry('e1'));
    const updated = await store.updateEntry('e1', { content: 'new', provenance: { tags: ['z'] } as any });
    expect(updated.content).toBe('new');
    expect(updated.id).toBe('e1');
    expect(updated.createdAt).toBe('2026-12-02T10:00:00.000Z');
    expect(updated.provenance.tags).toEqual(['z']);
    expect(updated.provenance.hash).toBe('abc123');
  });

  it('deletes entries and their links', async () => {
    await store.addEntry(entry('e1'));
    await store.addLink({ id: 'l1', entryId: 'e1', targetId: 't1', targetType: 'task', createdAt: '2026-12-02T10:00:00Z' });
    expect(await store.deleteEntry('e1')).toBe(true);
    expect(await store.getLinksForEntry('e1')).toEqual([]);
    expect(await store.deleteEntry('e1')).toBe(false);
  });

  it('adds and queries links bidirectionally', async () => {
    await store.addEntry(entry('e1'));
    await store.addEntry(entry('e2'));
    await store.addLink({ id: 'l1', entryId: 'e1', targetId: 'task-1', targetType: 'task', createdAt: '2026-12-02T10:00:00Z' });
    await store.addLink({ id: 'l2', entryId: 'e2', targetId: 'task-1', targetType: 'task', createdAt: '2026-12-02T10:00:00Z' });
    await store.addLink({ id: 'l3', entryId: 'e2', targetId: 'note-1', targetType: 'note', createdAt: '2026-12-02T10:00:00Z' });
    expect((await store.getLinksForEntry('e2')).map(l => l.id).sort()).toEqual(['l2', 'l3']);
    expect((await store.getLinksForTarget('task-1')).map(l => l.id).sort()).toEqual(['l1', 'l2']);
    expect((await store.getLinksForTarget('task-1', 'task')).map(l => l.id).sort()).toEqual(['l1', 'l2']);
    expect((await store.getLinksForTarget('note-1', 'task'))).toEqual([]);
    expect(await store.deleteLink('l1')).toBe(true);
    expect(await store.deleteLink('l1')).toBe(false);
  });

  it('rejects links to missing entries', async () => {
    await expect(store.addLink({ id: 'l1', entryId: 'ghost', targetId: 't', targetType: 'task', createdAt: '2026-12-02T10:00:00Z' })).rejects.toThrow('Entry not found');
  });
});
