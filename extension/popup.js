const status = document.getElementById('status');
const list = document.getElementById('list');

function setStatus(msg) { status.textContent = msg; }

async function send(type) {
  return chrome.runtime.sendMessage({ type });
}

async function refresh() {
  const res = await send('list');
  if (!res?.ok) { setStatus('Error: ' + (res?.error ?? 'unknown')); return; }
  const entries = res.entries.slice().reverse().slice(0, 20);
  list.innerHTML = entries.map(e => `
    <li>
      <div><strong>${escapeHtml(e.kind)}</strong> — ${escapeHtml((e.content || '').slice(0, 80))}</div>
      <div class="meta">${escapeHtml(e.provenance.sourceTitle ?? e.provenance.sourceUrl ?? '')} · ${escapeHtml(e.provenance.timestamp)}</div>
      <div class="hash">${escapeHtml(e.provenance.hash.slice(0, 16))}…</div>
    </li>`).join('') || '<li>No entries yet.</li>';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

document.getElementById('cap-clip').addEventListener('click', async () => {
  const res = await send('capture-clipboard');
  setStatus(res?.ok ? 'Clipboard captured' : 'Error: ' + (res?.error ?? 'unknown'));
  refresh();
});
document.getElementById('cap-shot').addEventListener('click', async () => {
  const res = await send('capture-screenshot');
  setStatus(res?.ok ? 'Screenshot captured' : 'Error: ' + (res?.error ?? 'unknown'));
  refresh();
});
document.getElementById('verify').addEventListener('click', async () => {
  const res = await send('verify');
  if (res?.ok) setStatus(res.report.ok ? `Integrity OK (${res.report.checked} entries)` : `${res.report.issues.length} issue(s)`);
  else setStatus('Error: ' + (res?.error ?? 'unknown'));
});

refresh();
