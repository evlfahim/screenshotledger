#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  captureScreenshot, captureClipboard, importEntry,
  linkEntryToNote, linkEntryToTask, exportLedger, verifyIntegrity, timeline,
} from './core/index.js';
import { FileLedgerStore } from './core/file-store.js';

const USAGE = `ScreenshotLedger CLI

Usage: screenshotledger <command> [options]

Commands:
  add <screenshot|clipboard|import> --content <text> [--title <t>] [--url <u>] [--app <a>] [--tags a,b]
  list [--query <q>] [--kind <kind>] [--tag <t>] [--limit <n>] [--order asc|desc]
  (newest-first by default; --limit shows the N newest matching entries)
  link <entryId> --task <id> | --note <id> [--label <l>]
  export [--format json|markdown|csv|checklist] [--out <file>]
  verify

Options:
  --db <path>   ledger file (default: $SCREENSHOTLEDGER_DB or ~/.screenshotledger/ledger.json)
`;

function dbPath(args: { values: Record<string, any> }): string {
  return args.values.db ?? process.env.SCREENSHOTLEDGER_DB ?? join(homedir(), '.screenshotledger', 'ledger.json');
}

function parseTags(s?: string): string[] {
  return s ? s.split(',').map(t => t.trim()).filter(Boolean) : [];
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(USAGE); return; }

  const { values, positionals } = parseArgs({
    args: argv.slice(1),
    allowPositionals: true,
    options: {
      db: { type: 'string' },
      content: { type: 'string' },
      title: { type: 'string' },
      url: { type: 'string' },
      app: { type: 'string' },
      tags: { type: 'string' },
      query: { type: 'string' },
      kind: { type: 'string' },
      tag: { type: 'string' },
      limit: { type: 'string' },
      order: { type: 'string' },
      task: { type: 'string' },
      note: { type: 'string' },
      label: { type: 'string' },
      format: { type: 'string' },
      out: { type: 'string' },
    },
  });
  const store = await FileLedgerStore.open(dbPath({ values }));

  if (cmd === 'add') {
    const kind = positionals[0] ?? 'import';
    const content = values.content;
    if (!content) throw new Error('--content is required');
    const input = { sourceTitle: values.title, sourceUrl: values.url, sourceApp: values.app, tags: parseTags(values.tags) };
    let entry;
    if (kind === 'screenshot') entry = await captureScreenshot(store, { ...input, content });
    else if (kind === 'clipboard') entry = await captureClipboard(store, { ...input, content });
    else if (kind === 'import') entry = await importEntry(store, content, input);
    else throw new Error(`Unknown kind: ${kind}`);
    console.log(`Added ${entry.kind} entry ${entry.id}`);
    return;
  }

  if (cmd === 'list') {
    const VALID_KINDS = ['screenshot', 'clipboard', 'import'] as const;
    if (values.kind !== undefined && !(VALID_KINDS as readonly string[]).includes(values.kind)) {
      console.error(`Error: unknown --kind '${values.kind}'`);
      console.error(`Usage: screenshotledger list [--query <q>] [--kind screenshot|clipboard|import] [--tag <t>] [--limit <n>] [--order asc|desc]`);
      process.exitCode = 1;
      return;
    }
    if (values.order !== undefined && values.order !== 'asc' && values.order !== 'desc') {
      console.error(`Error: unknown --order '${values.order}'`);
      console.error(`Usage: screenshotledger list [--query <q>] [--kind screenshot|clipboard|import] [--tag <t>] [--limit <n>] [--order asc|desc]`);
      process.exitCode = 1;
      return;
    }
    const limit = values.limit ? parseInt(values.limit, 10) : undefined;
    if (values.limit !== undefined && (!Number.isFinite(limit) || limit! < 1)) {
      console.error(`Error: --limit must be a positive integer`);
      process.exitCode = 1;
      return;
    }
    const shown = await timeline(store, {
      query: values.query,
      kind: values.kind as any,
      tags: values.tag ? [values.tag] : undefined,
      order: (values.order as 'asc' | 'desc' | undefined) ?? 'desc',
      limit,
    });
    for (const e of shown) {
      const p = e.provenance;
      console.log(`${p.timestamp}  ${e.kind.padEnd(10)} ${e.id}  ${p.sourceTitle ?? ''}  [${p.hash.slice(0, 12)}]`);
      console.log(`    ${e.content.replace(/\s+/g, ' ').slice(0, 120)}`);
    }
    console.log(`\n${shown.length} entr${shown.length === 1 ? 'y' : 'ies'}`);
    return;
  }

  if (cmd === 'link') {
    const entryId = positionals[0];
    if (!entryId) throw new Error('entryId is required');
    if (!values.task && !values.note) throw new Error('--task <id> or --note <id> is required');
    const link = values.task
      ? await linkEntryToTask(store, entryId, values.task, values.label)
      : await linkEntryToNote(store, entryId, values.note!, values.label);
    console.log(`Linked ${entryId} -> ${link.targetType}:${link.targetId} (${link.id})`);
    return;
  }

  if (cmd === 'export') {
    const format = (values.format ?? 'markdown') as any;
    const result = await exportLedger(store, { format });
    if (values.out) {
      const { writeFile } = await import('node:fs/promises');
      await writeFile(values.out, result.content);
      console.log(`Exported ${result.entryCount} entries to ${values.out}`);
    } else {
      process.stdout.write(result.content);
    }
    return;
  }

  if (cmd === 'verify') {
    const report = await verifyIntegrity(store);
    console.log(`Checked ${report.checked} entries: ${report.ok ? 'OK' : 'issues found'}`);
    for (const issue of report.issues) console.log(`  [${issue.problem}] ${issue.entryId}: ${issue.detail}`);
    if (!report.ok) process.exitCode = 1;
    return;
  }

  console.error(`Unknown command: ${cmd}\n\n${USAGE}`);
  process.exitCode = 1;
}

main().catch(err => { console.error(`Error: ${err.message}`); process.exitCode = 1; });
