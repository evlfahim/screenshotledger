import type { LedgerEntry, TaskLink, ExportOptions, ExportFormat } from './types.js';
import type { LedgerStore } from './store.js';

export interface ExportResult {
  format: ExportFormat;
  content: string;
  entryCount: number;
  linkCount: number;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return '"' + value.replace(/"/g, '""') + '"';
  return value;
}

function toJson(entries: LedgerEntry[], links: TaskLink[], includeProvenance: boolean, includeLinks: boolean): string {
  const data = entries.map((e) => ({
    id: e.id,
    kind: e.kind,
    content: e.content,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    ...(includeProvenance ? { provenance: e.provenance } : {}),
    ...(includeLinks ? { links: links.filter((l) => l.entryId === e.id) } : {}),
  }));
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), entries: data }, null, 2);
}

function toMarkdown(entries: LedgerEntry[], links: TaskLink[], includeProvenance: boolean, includeLinks: boolean): string {
  const lines: string[] = ['# ScreenshotLedger Export', ''];
  for (const e of entries) {
    lines.push(`## ${e.provenance.sourceTitle || e.id}`);
    lines.push('');
    lines.push(`- **ID:** \`${e.id}\``);
    lines.push(`- **Kind:** ${e.kind}`);
    if (includeProvenance) {
      const p = e.provenance;
      lines.push(`- **Source:** ${p.sourceApp || 'unknown'}${p.sourceUrl ? ` — ${p.sourceUrl}` : ''}`);
      lines.push(`- **Captured:** ${p.timestamp} (${p.captureMethod})`);
      lines.push(`- **Hash:** \`${p.hash}\``);
      if (p.tags.length) lines.push(`- **Tags:** ${p.tags.map((t) => `\`${t}\``).join(' ')}`);
    }
    lines.push('');
    lines.push('```');
    lines.push(e.content);
    lines.push('```');
    if (includeLinks) {
      const entryLinks = links.filter((l) => l.entryId === e.id);
      if (entryLinks.length) {
        lines.push('');
        lines.push('**Links:**');
        for (const l of entryLinks) lines.push(`- ${l.targetType}: \`${l.targetId}\`${l.label ? ` — ${l.label}` : ''}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function toCsv(entries: LedgerEntry[], links: TaskLink[], includeProvenance: boolean, includeLinks: boolean): string {
  const headers = ['id', 'kind', 'content'];
  if (includeProvenance) headers.push('source_app', 'source_url', 'source_title', 'timestamp', 'capture_method', 'hash', 'tags');
  if (includeLinks) headers.push('links');
  const rows = [headers.map(csvEscape).join(',')];
  for (const e of entries) {
    const row = [e.id, e.kind, e.content];
    if (includeProvenance) {
      const p = e.provenance;
      row.push(p.sourceApp || '', p.sourceUrl || '', p.sourceTitle || '', p.timestamp, p.captureMethod, p.hash, JSON.stringify(p.tags));
    }
    if (includeLinks) {
      row.push(JSON.stringify(links.filter((l) => l.entryId === e.id).map((l) => ({ targetType: l.targetType, targetId: l.targetId, label: l.label }))));
    }
    rows.push(row.map(csvEscape).join(','));
  }
  return rows.join('\n');
}

function toChecklist(entries: LedgerEntry[], links: TaskLink[]): string {
  const lines: string[] = ['# ScreenshotLedger Checklist', ''];
  for (const e of entries) {
    const entryLinks = links.filter((l) => l.entryId === e.id);
    const tasks = entryLinks.filter((l) => l.targetType === 'task');
    const title = e.provenance.sourceTitle || e.id;
    if (tasks.length) {
      for (const t of tasks) lines.push(`- [ ] ${title} — task \`${t.targetId}\`${t.label ? ` (${t.label})` : ''}`);
    } else {
      lines.push(`- [ ] ${title}`);
    }
  }
  return lines.join('\n');
}

export async function exportLedger(store: LedgerStore, options: ExportOptions): Promise<ExportResult> {
  const all = await store.listEntries();
  const ids = options.entryIds ? new Set(options.entryIds) : undefined;
  const entries = (ids ? all.filter((e) => ids.has(e.id)) : all).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const allLinks = await store.listLinks();
  const entryIds = new Set(entries.map((e) => e.id));
  const links = allLinks.filter((l) => entryIds.has(l.entryId));
  const includeProvenance = options.includeProvenance !== false;
  const includeLinks = options.includeLinks !== false;

  let content: string;
  switch (options.format) {
    case 'json': content = toJson(entries, links, includeProvenance, includeLinks); break;
    case 'markdown': content = toMarkdown(entries, links, includeProvenance, includeLinks); break;
    case 'csv': content = toCsv(entries, links, includeProvenance, includeLinks); break;
    case 'checklist': content = toChecklist(entries, links); break;
    default: throw new Error(`Unsupported export format: ${options.format}`);
  }
  return { format: options.format, content, entryCount: entries.length, linkCount: links.length };
}
