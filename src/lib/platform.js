// One Kova app for the browser and Kova Desktop.
// Every local tool (projects, files, code, diff, terminal, previews, export) goes through the Kova site's
// local API, so both run the exact same code. Kova Desktop only adds native extras: window size and
// opening links in your own browser.

const isTauri = () => typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);

/** True inside the Kova Desktop window. */
export const isDesktop = isTauri;

/**
 * Runs one of Kova's local tools. Same names and arguments as the old desktop commands.
 * Rejects with a plain message string, like the desktop app did.
 */
export async function invoke(cmd, args = {}) {
  // Calls to the Kova site itself (pages, engine): same origin, no local tool needed.
  if (cmd === 'kova_site') {
    const res = await fetch(args.path, {
      method: args.method || 'GET',
      headers: args.body ? { 'Content-Type': 'application/json' } : {},
      body: args.body ?? undefined,
    });
    return JSON.stringify({ status: res.status, body: await res.text() });
  }

  let res;
  try {
    res = await fetch('/api/kova/local', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-kova-app': '1' },
      body: JSON.stringify({ cmd, args }),
    });
  } catch {
    throw 'Kova is not running. Start it with launch-desktop.bat.';
  }
  const data = await res.json().catch(() => ({ ok: false, error: `Kova returned ${res.status}` }));
  if (!data.ok) throw data.error || 'The command failed.';
  return data.result;
}

/** Resizes the Kova Desktop window. In a browser, the browser controls the window size. */
export async function setWindowSize(width, height) {
  if (!isTauri()) throw new Error('Window size can be changed in Kova Desktop. In a browser, resize the browser window.');
  const { getCurrentWindow, LogicalSize } = await import('@tauri-apps/api/window');
  await getCurrentWindow().setSize(new LogicalSize(width, height));
}

/** Opens a link in the person's own browser. */
export async function openExternal(url) {
  if (isTauri()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch {
      // fall through to a new tab
    }
  }
  window.open(url, '_blank', 'noopener');
}
