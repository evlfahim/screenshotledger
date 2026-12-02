# ScreenshotLedger

> A local-first ledger that hangs screenshots and clipboard items on a line, proves where each came from, and links them to notes/tasks with one-click export.

Task: ScreenshotLedger: local-first screenshot/copy ledger that hangs screenshots and clipboard on a line, links to notes/tasks, one-click export; better than tendedero by adding provenance and task linkage #productivity #web #browser _(idea from Jarvis)_

## Why it is better than what exists
- tendedero

## Features
- Local-first storage with no required paid services
- Screenshot and clipboard capture with stable IDs and content hashes
- Provenance: source app/URL/title, timestamp, capture method, hash, tags
- Bidirectional links to local notes and tasks
- Timeline, search, and filter views
- One-click export to JSON, Markdown, CSV, and task-ready checklists
- Integrity check for tampered or missing entries
- Browser extension and CLI from one shared core

## Stack
TypeScript/Node core with vitest, plain web UI, IndexedDB/localStorage adapter, Manifest V3 browser extension, no network dependency

## Becoming a plugin
Keep src/core UI-free; expose add/list/link/export/verify as a typed API. Wrap as a browser extension for capture and as a CLI/Obsidian-style plugin by importing the same core and storage adapter.

## Steps
- [ ] 1. Scaffold project: npm init, add TypeScript, vitest, and a src/core folder; run npm test
- [ ] 2. Define core types for entries, provenance, task links, and export formats; run npm test
- [ ] 3. Implement ledger store interface with in-memory adapter and unit tests; run npm test
- [ ] 4. Implement capture/import API for screenshots and clipboard text with timestamp, source, and hash; run npm test
- [ ] 5. Implement provenance and integrity verification; run npm test
- [ ] 6. Implement task/note linkage with bidirectional indexes; run npm test
- [ ] 7. Add timeline/search/filter core query API; run npm test
- [ ] 8. Add export to JSON/Markdown/CSV with provenance and task links; run npm test
- [ ] 9. Build plain web UI for timeline, search, links, and export button; run npm run build
- [ ] 10. Add CLI commands add/list/link/export/verify; run node dist/cli.js list
- [ ] 11. Add Manifest V3 extension capture path using the shared core; run npm test and load extension
- [ ] 12. Verify offline behavior and local persistence; run npm test
- [ ] 13. Write README with run instructions, data location, and plugin wrapping notes; run npm test
