import type { LedgerEntry, IntegrityIssue, IntegrityReport } from './types.js';
import type { LedgerStore } from './store.js';
import { hashContent } from './capture.js';

export function verifyEntry(entry: LedgerEntry): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  if (!entry.content || entry.content.trim().length === 0) {
    issues.push({ entryId: entry.id, problem: 'missing-content', detail: 'Entry has no content' });
  }
  const p = entry.provenance;
  if (!p) {
    issues.push({ entryId: entry.id, problem: 'missing-provenance', detail: 'Entry has no provenance' });
    return issues;
  }
  if (!p.timestamp || Number.isNaN(Date.parse(p.timestamp))) {
    issues.push({ entryId: entry.id, problem: 'missing-timestamp', detail: 'Provenance timestamp is missing or invalid' });
  }
  if (p.hash !== hashContent(entry.content ?? '')) {
    issues.push({ entryId: entry.id, problem: 'hash-mismatch', detail: 'Content hash does not match stored hash' });
  }
  if (!p.captureMethod) {
    issues.push({ entryId: entry.id, problem: 'missing-provenance', detail: 'Provenance is missing capture method' });
  }
  return issues;
}

export async function verifyIntegrity(store: LedgerStore): Promise<IntegrityReport> {
  const entries = await store.listEntries();
  const issues: IntegrityIssue[] = [];
  for (const entry of entries) {
    issues.push(...verifyEntry(entry));
  }
  return { ok: issues.length === 0, checked: entries.length, issues };
}
