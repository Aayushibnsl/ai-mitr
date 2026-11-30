/**
 * AI Mitr service worker.
 *
 * Thin by design. It owns three things a page cannot do for itself:
 *
 *   1. opening the lesson's website in a tab
 *   2. injecting the guide into that tab
 *   3. relaying messages between the side panel and the guide
 *
 * It deliberately holds no lesson logic. All teaching decisions live in the
 * side panel, so they stay testable as plain functions rather than inside a
 * service worker that Chrome may terminate at any moment.
 */

type PanelRequest =
  | { type: 'MITR_OPEN_SITE'; url: string }
  | { type: 'MITR_RELAY'; tabId: number; message: unknown }
  | { type: 'MITR_ACTIVE_TAB' }
  | { type: 'MITR_INJECT'; tabId: number };

chrome.runtime.onInstalled.addListener(() => {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {
    /* older Chrome: the user opens the panel from the toolbar menu */
  });
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.windowId !== undefined) {
    void chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  }
});

/**
 * In-flight injections, so concurrent callers share one attempt rather than
 * each running `executeScript`. The content script also guards itself, but not
 * racing in the first place keeps the logs clean.
 */
const injecting = new Map<number, Promise<boolean>>();

/** Inject the guide. Returns true when the tab is ready to be guided. */
function inject(tabId: number): Promise<boolean> {
  const existing = injecting.get(tabId);
  if (existing) return existing;
  const attempt = injectOnce(tabId).finally(() => injecting.delete(tabId));
  injecting.set(tabId, attempt);
  return attempt;
}

async function injectOnce(tabId: number): Promise<boolean> {
  try {
    // Already there? A ping is cheaper than a re-injection.
    const pong = await chrome.tabs.sendMessage(tabId, { type: 'MITR_PING' }).catch(() => null);
    if (pong) return true;
  } catch {
    /* not injected yet */
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: false },
      files: ['content.js'],
    });
    return true;
  } catch {
    // Host permission not granted for this origin, or a restricted page.
    return false;
  }
}

/** The request types the panel sends. Anything else is not ours to handle. */
const PANEL_REQUESTS = new Set(['MITR_OPEN_SITE', 'MITR_RELAY', 'MITR_ACTIVE_TAB', 'MITR_INJECT']);

chrome.runtime.onMessage.addListener((request: PanelRequest, _sender, respond) => {
  // Dispatch on the message type, NOT on whether the sender is a tab.
  //
  // The previous version bailed out when `sender.tab` was set, to ignore
  // content-script chatter. That silently dropped every request from a panel
  // opened as a normal tab — which is exactly how the microphone-permission
  // flow works — and the caller just saw an undefined reply with no error.
  // Content-script messages have their own types and fall through to `false`
  // on their own, so the guard was never needed.
  if (!PANEL_REQUESTS.has(request.type)) return false;

  switch (request.type) {
    case 'MITR_OPEN_SITE': {
      // Respond as soon as the tab exists. Waiting here for `status: complete`
      // meant holding a service worker alive across a 25-second timeout, which
      // Chrome is free to terminate. The panel polls for readiness instead, and
      // `tabs.onUpdated` below injects the guide when the page finishes loading.
      void (async () => {
        try {
          const existing = await chrome.tabs.query({ url: `${request.url}*` });
          const found = existing[0];
          const tab = found?.id
            ? await chrome.tabs.update(found.id, { active: true })
            : await chrome.tabs.create({ url: request.url, active: true });

          if (!tab?.id) {
            respond({ ok: false, reason: 'no-tab' });
            return;
          }
          // Best-effort immediate injection; harmless if the page is still
          // loading, because onUpdated will try again.
          void inject(tab.id);
          respond({ ok: true, tabId: tab.id });
        } catch (error) {
          respond({ ok: false, reason: String(error) });
        }
      })();
      return true;
    }

    case 'MITR_INJECT': {
      void inject(request.tabId).then((ok) => respond({ ok }));
      return true;
    }

    case 'MITR_ACTIVE_TAB': {
      void chrome.tabs.query({ active: true, lastFocusedWindow: true }).then((tabs) => {
        const tab = tabs[0];
        respond({ ok: Boolean(tab), tabId: tab?.id, url: tab?.url, title: tab?.title });
      });
      return true;
    }

    case 'MITR_RELAY': {
      void chrome.tabs
        .sendMessage(request.tabId, request.message)
        .then((result) => respond({ ok: true, result }))
        .catch(() => respond({ ok: false }));
      return true;
    }

    default:
      return false;
  }
});

// Re-inject after the learner navigates within a guided site, so a ring
// survives moving from the dashboard into the editor.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== 'complete') return;
  void inject(tabId);
});
