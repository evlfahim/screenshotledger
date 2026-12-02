# ScreenshotLedger

A local-first ledger that hangs screenshots and clipboard items on a line, proves where each came from, and links them to notes/tasks with one-click export.

![ScreenshotLedger desktop](docs/screenshots/desktop.png)

No network dependency, no required paid services. All data stays on your machine.

## Why ScreenshotLedger over tendedero

| | tendedero | ScreenshotLedger |
|---|---|---|
| Provenance | — | Source app/URL/title, timestamp, capture method, SHA-256 hash, tags |
| Task/note linkage | — | Bidirectional links to local notes and tasks |
| Integrity check | — | `verify` recomputes hashes; reports tampered/missing entries |
| Export | — | JSON, Markdown, CSV, task-ready checklist |
| Surfaces | — | Web UI, CLI, Manifest V3 extension from one shared core |
| Storage | — | Pluggable: in-memory, localStorage, JSON file, chrome.storage.local |

ScreenshotLedger is built for people who want a verifiable, linkable record of what they copied or captured — not just a pile of images.

## Features

- Local-first storage (in-memory, localStorage, JSON file, or chrome.storage.local)
- Screenshot and clipboard capture with stable IDs and content hashes (SHA-256)
- Provenance: source app/URL/title, timestamp, capture method, hash, tags
- Bidirectional links to local notes and tasks
- Timeline, search, and filter views
- One-click export to JSON, Markdown, CSV, and task-ready checklists
- Integrity check for tampered or missing entries
- Browser extension and CLI from one shared core

## Install & run

```sh
npm install
npm run build   # tsc + web bundle + extension bundle
npm test        # vitest
```

### Web UI

```sh
npm run dev     # builds web bundle, serves web/ on http://localhost:8080
```

Or open `web/index.html` after `npm run build` (via any static server; `file://` works for most features).

Data location (web): `localStorage` keys prefixed `screenshotledger:` in the browser profile.

![ScreenshotLedger mobile](docs/screenshots/mobile.png)

### CLI

```sh
npm run build
node dist/cli.js <command>
```

Or install the bin: `npm link` → `screenshotledger`.

```sh
screenshotledger add clipboard --content "text" [--title t] [--url u] [--app a] [--tags a,b]
screenshotledger add screenshot --content "text" [--title t] [--url u] [--app a] [--tags a,b]
screenshotledger list [--query q] [--kind screenshot|clipboard|import] [--tag t] [--limit n] [--order asc|desc]
# list is newest-first by default; --limit shows the N newest matching entries (not the oldest)
screenshotledger link <entryId> --task <id> | --note <id> [--label l]
screenshotledger export [--format json|markdown|csv|checklist] [--out file]
# CSV: the `tags` column is a JSON array string and the `links` column is a JSON array of {targetType,targetId,label} objects, so spaces/commas inside values are unambiguous.
screenshotledger verify
```

Data location (CLI): `~/.screenshotledger/ledger.json` (override with `--db <path>` or `SCREENSHOTLEDGER_DB`).

### Browser extension

Load unpacked:

1. `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. **Load unpacked** → select the `extension/` folder

The popup captures clipboard/screenshot entries, lists entries with provenance, and runs integrity verification. Data lives in `chrome.storage.local`.

## Tests

```sh
npm test        # vitest, 52 tests
npm run typecheck
```

## Architecture

```
src/core/        UI-free typed core (types, capture, verify, linkage, query, export, stores)
src/cli.ts       Node CLI (FileLedgerStore)
web/             Plain web UI (LocalStorageLedgerStore), bundled with esbuild
extension/       Manifest V3 extension (ChromeStorageLedgerStore), bundled with esbuild
test/            vitest suite
```

Core API (`src/core/index.ts`): `captureScreenshot`, `captureClipboard`, `importEntry`, `verifyIntegrity`, `linkEntryToTask`, `linkEntryToNote`, `queryLedger`, `exportLedger`, plus store adapters (`InMemoryLedgerStore`, `LocalStorageLedgerStore`, `FileLedgerStore`, `ChromeStorageLedgerStore`).

## Becoming a plugin

The core is UI-free and browser-safe (no `node:` imports in `src/core` except `file-store.ts`, which is node-only and not re-exported from the core index). To wrap as a plugin:

- **Obsidian-style plugin / Node plugin**: `import { ... } from 'screenshotledger'` (or `src/core/index.ts`) and pass a `LedgerStore` implementation. For persistence, reuse `FileLedgerStore` or write a thin adapter over your plugin's data API.
- **Browser extension**: import the same core; use `ChromeStorageLedgerStore` (see `extension/store.js`).
- **Custom storage**: implement the `LedgerStore` interface (`addEntry`, `getEntry`, `listEntries`, `updateEntry`, `deleteEntry`, `addLink`, `listLinks`, `deleteLink`, `clear`) and pass it to the core functions.

## Data & integrity

Each entry carries a SHA-256 content hash. `verify` recomputes hashes and reports tampered or missing entries. Exports include provenance and task/note links; `--format checklist` produces a task-ready checklist.

## License

MIT
