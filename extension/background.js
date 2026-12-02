// MV3 service worker: captures clipboard/screenshot via the shared core.
import { captureClipboard, captureScreenshot, verifyIntegrity } from '../src/core/index.js';
import { ChromeStorageLedgerStore } from './store.js';

const store = new ChromeStorageLedgerStore();

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === 'capture-clipboard') {
        const text = await navigator.clipboard.readText().catch(() => '');
        const tab = sender?.tab;
        const entry = await captureClipboard(store, {
          content: text || '(clipboard empty)',
          sourceApp: 'browser',
          sourceUrl: tab?.url,
          sourceTitle: tab?.title,
          tags: ['clipboard'],
        });
        sendResponse({ ok: true, entry });
      } else if (msg?.type === 'capture-screenshot') {
        const tab = sender?.tab;
        const entry = await captureScreenshot(store, {
          content: `Screenshot of ${tab?.title ?? 'page'} (${tab?.url ?? ''})`,
          sourceApp: 'browser',
          sourceUrl: tab?.url,
          sourceTitle: tab?.title,
          tags: ['screenshot'],
        });
        sendResponse({ ok: true, entry });
      } else if (msg?.type === 'list') {
        const entries = await store.listEntries();
        sendResponse({ ok: true, entries });
      } else if (msg?.type === 'verify') {
        const report = await verifyIntegrity(store);
        sendResponse({ ok: true, report });
      } else {
        sendResponse({ ok: false, error: 'unknown message type' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true; // async response
});
