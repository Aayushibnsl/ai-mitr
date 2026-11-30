/**
 * Defensive access to the extension runtime.
 *
 * In MV3 the service worker is terminated whenever Chrome feels like it, and
 * reloading the extension invalidates every open page's port. When that
 * happens `chrome.runtime` can disappear mid-session, and an unguarded
 * `chrome.runtime.onMessage.addListener(...)` throws
 * `Cannot read properties of undefined (reading 'onMessage')` — which takes the
 * whole panel down and silently resets the lesson.
 *
 * Every runtime call in the panel goes through here instead, so a dead context
 * becomes a recoverable message rather than a crash.
 */

export type RuntimeState = 'ok' | 'invalidated';

function runtime(): typeof chrome.runtime | null {
  try {
    if (typeof chrome === 'undefined') return null;
    // Touching `.id` throws once the context is invalidated.
    if (!chrome.runtime?.id) return null;
    return chrome.runtime;
  } catch {
    return null;
  }
}

export function runtimeAlive(): boolean {
  return runtime() !== null;
}

/** Send a message, resolving to null when the runtime is gone. */
export async function sendMessage<T = unknown>(message: unknown): Promise<T | null> {
  const api = runtime();
  if (!api) return null;
  try {
    return (await api.sendMessage(message)) as T;
  } catch {
    // "Receiving end does not exist" while the worker restarts, or the context
    // was invalidated. Either way the caller should treat it as "no answer".
    return null;
  }
}

/**
 * Subscribe to runtime messages. Returns an unsubscribe function that is safe
 * to call even if the context died in the meantime.
 */
export function onMessage<T>(listener: (message: T) => void): () => void {
  const wrapped = (message: unknown) => listener(message as T);
  const api = runtime();
  if (!api?.onMessage) return () => {};
  try {
    api.onMessage.addListener(wrapped);
  } catch {
    return () => {};
  }
  return () => {
    try {
      runtime()?.onMessage.removeListener(wrapped);
    } catch {
      /* already gone */
    }
  };
}

/** Open a tab, or return false when the runtime is unavailable. */
export async function createTab(url: string): Promise<boolean> {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs) return false;
    await chrome.tabs.create({ url });
    return true;
  } catch {
    return false;
  }
}

export function extensionUrl(path: string): string {
  const api = runtime();
  try {
    return api?.getURL(path) ?? path;
  } catch {
    return path;
  }
}
