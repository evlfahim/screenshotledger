import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryLedgerStore, captureClipboard, linkEntry, linkEntryToNote, linkEntryToTask, unlink, getLinksForEntry, getLinksForTarget, LinkIndex } from '../src/core/index.js';

describe('task/note linkage', () => {
  let store: InMemoryLedgerStore;
  let entryId: string;

  beforeEach(async () => {
    store = new InMemoryLedgerStore();
    const e = await captureClipboard(store, { content: 'hello', sourceApp: 'test' });
    entryId = e.id;
  });

  it('links an entry to a note and a task', async () => {
    const n = await linkEntryToNote(store, entryId, 'note-1', 'my note');
    const t = await linkEntryToTask(store, entryId, 'task-1');
    expect(n.targetType).toBe('note');
    expect(t.targetType).toBe('task');
    expect(await getLinksForEntry(store, entryId)).toHaveLength(2);
  });

  it('queries links bidirectionally by target', async () => {
    await linkEntryToNote(store, entryId, 'note-1');
    await linkEntryToTask(store, entryId, 'task-1');
    expect(await getLinksForTarget(store, 'note-1', 'note')).toHaveLength(1);
    expect(await getLinksForTarget(store, 'task-1', 'task')).toHaveLength(1);
    expect(await getLinksForTarget(store, 'note-1', 'task')).toHaveLength(0);
  });

  it('throws when linking a missing entry', async () => {
    await expect(linkEntry(store, { entryId: 'nope', targetId: 't', targetType: 'task' })).rejects.toThrow();
  });

  it('unlinks and reflects in both directions', async () => {
    const l = await linkEntryToTask(store, entryId, 'task-1');
    expect(await unlink(store, l.id)).toBe(true);
    expect(await getLinksForEntry(store, entryId)).toHaveLength(0);
    expect(await getLinksForTarget(store, 'task-1')).toHaveLength(0);
  });

  it('LinkIndex indexes both directions and removes', async () => {
    const l1 = await linkEntryToNote(store, entryId, 'note-1');
    const l2 = await linkEntryToTask(store, entryId, 'task-1');
    const idx = await LinkIndex.fromStore(store);
    expect(idx.forEntry(entryId)).toHaveLength(2);
    expect(idx.forTarget('note-1', 'note')).toHaveLength(1);
    expect(idx.forTarget('task-1')).toHaveLength(1);
    expect(idx.size).toBe(2);
    idx.remove(l1.id);
    expect(idx.forEntry(entryId)).toHaveLength(1);
    expect(idx.forTarget('note-1', 'note')).toHaveLength(0);
    idx.remove(l2.id);
    expect(idx.size).toBe(0);
  });
});
