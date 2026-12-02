export type CaptureMethod = 'screenshot' | 'clipboard' | 'import';

export interface Provenance {
  sourceApp?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  timestamp: string; // ISO 8601
  captureMethod: CaptureMethod;
  hash: string; // content hash (sha256 hex)
  tags: string[];
}

export interface LedgerEntry {
  id: string; // stable id
  kind: 'screenshot' | 'clipboard' | 'import';
  content: string; // text content or data URI / path reference
  provenance: Provenance;
  createdAt: string;
  updatedAt: string;
}

export type LinkType = 'note' | 'task';

export interface TaskLink {
  id: string;
  entryId: string;
  targetId: string;
  targetType: LinkType;
  label?: string;
  createdAt: string;
}

export interface NoteRef {
  id: string;
  title: string;
  body?: string;
}

export interface TaskRef {
  id: string;
  title: string;
  done: boolean;
}

export type ExportFormat = 'json' | 'markdown' | 'csv' | 'checklist';

export interface ExportOptions {
  format: ExportFormat;
  entryIds?: string[];
  includeProvenance?: boolean;
  includeLinks?: boolean;
}

export interface QueryFilter {
  query?: string;
  tags?: string[];
  kind?: LedgerEntry['kind'];
  captureMethod?: CaptureMethod;
  from?: string; // ISO date
  to?: string;
}

export interface IntegrityIssue {
  entryId: string;
  problem: 'missing-content' | 'hash-mismatch' | 'missing-provenance' | 'missing-timestamp';
  detail: string;
}

export interface IntegrityReport {
  ok: boolean;
  checked: number;
  issues: IntegrityIssue[];
}
