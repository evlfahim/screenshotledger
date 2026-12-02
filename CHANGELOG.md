# Changelog

## 0.1.0

First public release.

- Local-first ledger with pluggable storage (in-memory, localStorage, JSON file, chrome.storage.local)
- Screenshot and clipboard capture with stable IDs and SHA-256 content hashes
- Provenance: source app/URL/title, timestamp, capture method, hash, tags
- Bidirectional links to local notes and tasks
- Timeline, search, and filter views (newest-first by default)
- Export to JSON, Markdown, CSV (JSON-encoded tags/links columns), and task-ready checklists
- Integrity verification for tampered or missing entries
- Plain web UI, Node CLI (`add`/`list`/`link`/`export`/`verify`), and Manifest V3 browser extension from one shared core
