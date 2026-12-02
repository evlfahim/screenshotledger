import {
  LocalStorageLedgerStore,
  captureClipboard, captureScreenshot, importEntry,
  timeline, exportLedger, verifyIntegrity, linkEntryToTask, linkEntryToNote,
} from '../src/core/index.ts';

const store = new LocalStorageLedgerStore();

const $ = (id) => document.getElementById(id);
const timelineEl = $('timeline');
const countEl = $('entry-count');
const exportOut = $('export-output');

function parseTags(s) { return s.split(',').map(t => t.trim()).filter(Boolean); }

async function refresh() {
  const q = $('search-input').value.trim();
  const kind = $('kind-filter').value || undefined;
  const entries = await timeline(store, { query: q || undefined, kind, order: 'desc', limit: 200 });
  countEl.textContent = `(${entries.length})`;
  if (!entries.length) {
    timelineEl.innerHTML = '<div class="empty">No entries yet. Capture something above.</div>';
    return;
  }
  timelineEl.innerHTML = '';
  for (const e of entries) {
    const links = await store.getLinksForEntry(e.id);
    const div = document.createElement('div');
    div.className = 'entry';
    const p = e.provenance;
    div.innerHTML = `
      <div class="entry-head">
        <span class="entry-title">${escapeHtml(p.sourceTitle || e.id)}</span>
        <span class="entry-meta">${escapeHtml(p.timestamp)} · ${p.captureMethod}</span>
      </div>
      <div class="entry-content">${escapeHtml(e.content)}</div>
      <div class="tags">${p.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
      <div class="links">${links.length ? links.map(l => `<span class="badge">${l.targetType}: ${escapeHtml(l.targetId)}</span>`).join('') : '<span class="muted">no links</span>'}</div>
      <div class="hash">${escapeHtml(p.hash)}</div>
    `;
    timelineEl.appendChild(div);
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function doCapture(kind) {
  const content = $('capture-content').value.trim();
  if (!content) { alert('Enter some content first.'); return; }
  const input = {
    content,
    sourceTitle: $('capture-title').value.trim() || undefined,
    tags: parseTags($('capture-tags').value),
    sourceApp: 'web-ui',
    sourceUrl: location.href,
  };
  if (kind === 'clipboard') await captureClipboard(store, input);
  else if (kind === 'screenshot') await captureScreenshot(store, input);
  else await importEntry(store, content, { sourceTitle: input.sourceTitle, tags: input.tags, sourceApp: 'web-ui', sourceUrl: location.href });
  $('capture-content').value = '';
  $('capture-title').value = '';
  $('capture-tags').value = '';
  await refresh();
}

$('btn-clipboard').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text) $('capture-content').value = text;
  } catch { /* permission denied; user can paste manually */ }
  await doCapture('clipboard');
});
$('btn-screenshot').addEventListener('click', () => doCapture('screenshot'));
$('btn-import').addEventListener('click', () => doCapture('import'));
$('btn-refresh').addEventListener('click', refresh);
$('search-input').addEventListener('input', debounce(refresh, 250));
$('kind-filter').addEventListener('change', refresh);

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

document.querySelectorAll('#export-panel button[data-format]').forEach(btn => {
  btn.addEventListener('click', async () => {
    const res = await exportLedger(store, { format: btn.dataset.format });
    exportOut.textContent = res.content;
  });
});

$('btn-verify').addEventListener('click', async () => {
  const report = await verifyIntegrity(store);
  exportOut.textContent = report.ok
    ? `Integrity OK — ${report.checked} entries checked.`
    : `Integrity issues (${report.issues.length}):\n` + report.issues.map(i => `- [${i.problem}] ${i.entryId}: ${i.detail}`).join('\n');
});

// Demo link helper: link the most recent entry to a task via prompt
document.addEventListener('keydown', async (e) => {
  if (e.key === 'l' && !e.target.matches('input,textarea')) {
    const entries = await timeline(store, { order: 'desc', limit: 1 });
    if (!entries.length) return;
    const taskId = prompt('Task id to link to:');
    if (taskId) { await linkEntryToTask(store, entries[0].id, taskId); await refresh(); }
  }
});

refresh();
