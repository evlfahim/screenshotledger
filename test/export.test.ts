import { describe, it, expect } from 'vitest';
import { InMemoryLedgerStore, captureClipboard, linkEntryToTask, exportLedger } from '../src/core/index.js';

async function seed() {
  const store = new InMemoryLedgerStore();
  const a = await captureClipboard(store, { content: 'hello world', sourceApp: 'browser', sourceUrl: 'https://example.com', sourceTitle: 'Example', tags: ['web'] });
  const b = await captureClipboard(store, { content: 'second, with comma\nand newline', sourceApp: 'terminal', tags: [] });
  await linkEntryToTask(store, a.id, 'task-1', 'Review');
  return { store, a, b };
}

describe('exportLedger', () => {
  it('exports JSON with provenance and links', async () => {
    const { store } = await seed();
    const r = await exportLedger(store, { format: 'json' });
    const parsed = JSON.parse(r.content);
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.entries[0].provenance.sourceApp).toBe('browser');
    expect(parsed.entries[0].links[0].targetId).toBe('task-1');
    expect(r.entryCount).toBe(2);
    expect(r.linkCount).toBe(1);
  });
  it('exports Markdown with sections', async () => {
    const { store } = await seed();
    const r = await exportLedger(store, { format: 'markdown' });
    expect(r.content).toContain('# ScreenshotLedger Export');
    expect(r.content).toContain('Example');
    expect(r.content).toContain('task-1');
  });
  it('exports CSV with escaping', async () => {
    const { store } = await seed();
    const r = await exportLedger(store, { format: 'csv' });
    const lines = r.content.split('\n');
    expect(lines[0]).toContain('source_app');
    expect(r.content).toContain('"second, with comma\nand newline"');
  });
  it('exports checklist with task links', async () => {
    const { store } = await seed();
    const r = await exportLedger(store, { format: 'checklist' });
    expect(r.content).toContain('- [ ] Example — task `task-1`');
  });
  it('filters by entryIds and can omit provenance/links', async () => {
    const { store, a } = await seed();
    const r = await exportLedger(store, { format: 'json', entryIds: [a.id], includeProvenance: false, includeLinks: false });
    const parsed = JSON.parse(r.content);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0].provenance).toBeUndefined();
    expect(parsed.entries[0].links).toBeUndefined();
  });
});
