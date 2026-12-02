import { describe, it, expect } from 'vitest';
import type { LedgerEntry, Provenance, TaskLink, ExportFormat, QueryFilter, IntegrityReport } from '../src/core/index.js';

describe('core types', () => {
  it('builds a valid entry', () => {
    const provenance: Provenance = {
      sourceApp: 'browser',
      sourceUrl: 'https://example.com',
      sourceTitle: 'Example',
      timestamp: new Date().toISOString(),
      captureMethod: 'screenshot',
      hash: 'abc123',
      tags: ['web'],
    };
    const entry: LedgerEntry = {
      id: 'e1',
      kind: 'screenshot',
      content: 'data:image/png;base64,xyz',
      provenance,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    expect(entry.provenance.hash).toBe('abc123');
  });

  it('builds a task link', () => {
    const link: TaskLink = { id: 'l1', entryId: 'e1', targetId: 't1', targetType: 'task', createdAt: new Date().toISOString() };
    expect(link.targetType).toBe('task');
  });

  it('accepts all export formats', () => {
    const formats: ExportFormat[] = ['json', 'markdown', 'csv', 'checklist'];
    expect(formats).toHaveLength(4);
  });

  it('accepts query filter and integrity report shapes', () => {
    const f: QueryFilter = { query: 'x', tags: ['a'], kind: 'clipboard' };
    const r: IntegrityReport = { ok: true, checked: 1, issues: [] };
    expect(f.tags).toContain('a');
    expect(r.ok).toBe(true);
  });
});
