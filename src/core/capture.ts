import { createHash, randomUUID } from 'node:crypto';
import type { LedgerEntry, Provenance, CaptureMethod } from './types.js';
import type { LedgerStore } from './store.js';

export function hashContent(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

export interface CaptureInput {
  content: string;
  sourceApp?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  tags?: string[];
  timestamp?: string;
}

export interface CaptureResult {
  entry: LedgerEntry;
}

function buildProvenance(method: CaptureMethod, content: string, input: CaptureInput): Provenance {
  return {
    sourceApp: input.sourceApp,
    sourceUrl: input.sourceUrl,
    sourceTitle: input.sourceTitle,
    timestamp: input.timestamp ?? new Date().toISOString(),
    captureMethod: method,
    hash: hashContent(content),
    tags: [...(input.tags ?? [])],
  };
}

function makeEntry(kind: LedgerEntry['kind'], method: CaptureMethod, content: string, input: CaptureInput): LedgerEntry {
  const now = new Date().toISOString();
  const provenance = buildProvenance(method, content, input);
  return {
    id: randomUUID(),
    kind,
    content,
    provenance,
    createdAt: now,
    updatedAt: now,
  };
}

export async function captureScreenshot(store: LedgerStore, input: CaptureInput): Promise<LedgerEntry> {
  const entry = makeEntry('screenshot', 'screenshot', input.content, input);
  return store.addEntry(entry);
}

export async function captureClipboard(store: LedgerStore, input: CaptureInput): Promise<LedgerEntry> {
  const entry = makeEntry('clipboard', 'clipboard', input.content, input);
  return store.addEntry(entry);
}

export async function importEntry(store: LedgerStore, content: string, input: Omit<CaptureInput, 'content'> = {}): Promise<LedgerEntry> {
  const entry = makeEntry('text', 'import', content, { ...input, content });
  return store.addEntry(entry);
}
