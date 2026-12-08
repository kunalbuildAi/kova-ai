import React from 'react';
import { ArrowLeft, Crosshair, ExternalLink, LayoutTemplate, RefreshCw } from 'lucide-react';
import { openExternal } from '../lib/platform';

// The Kova app is served by the Kova site, so pages live on the same address.
export const KOVA_SITE = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
export const KOVA_PAGES_HOME = `${KOVA_SITE}/kova`;

/** Short label for the address pill: "/kova/forno-azul/edit" -> "forno-azul · editor". */
function describe(url) {
  const path = url.replace(KOVA_SITE, '').split('?')[0];
  if (path === '/kova' || path === '/kova/') return 'All pages';
  const match = path.match(/^\/kova\/([^/]+)(\/edit)?/);
  if (!match) return path;
  if (match[2]) return `${match[1]} · editor`;
  return /[?&]inspect=1/.test(url) ? `${match[1]} · inspect` : `${match[1]} · live page`;
}

/** The page slug shown in the frame, if any. */
function slugOf(url) {
  const match = url.replace(KOVA_SITE, '').split('?')[0].match(/^\/kova\/([^/]+)/);
  return match ? match[1] : null;
}

/**
 * Toolbar for the Pages workbench: back to the page list, reload, and open in the browser.
 * The pages screen itself is the Kova site, shown in an iframe below (see App.jsx).
 */
export function KovaPagesToolbar({ url, onNavigate, onReload }) {
  const atHome = url.split('?')[0].replace(/\/$/, '') === KOVA_PAGES_HOME;
  return (
    <>
      <button
        type="button"
        className="tool-icon-btn"
        onClick={() => onNavigate(KOVA_PAGES_HOME)}
        disabled={atHome}
        title="Back to all pages"
        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
      >
        <ArrowLeft size={12} />
        <span>All pages</span>
      </button>

      <div className="preview-host-pill" title={url}>
        <LayoutTemplate size={12} style={{ flexShrink: 0 }} />
        <span>{describe(url)}</span>
      </div>

      <div className="preview-actions">
        {slugOf(url) && (
          <button
            type="button"
            className={`tool-icon-btn ${/[?&]inspect=1/.test(url) ? 'active' : ''}`}
            onClick={() =>
              onNavigate(
                /[?&]inspect=1/.test(url) ? `${KOVA_SITE}/kova/${slugOf(url)}` : `${KOVA_SITE}/kova/${slugOf(url)}?inspect=1`,
              )
            }
            title="Click parts of the page to change them with a free model or a worker"
            aria-pressed={/[?&]inspect=1/.test(url)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
          >
            <Crosshair size={12} />
            <span>Inspect</span>
          </button>
        )}
        <button
          type="button"
          className="tool-icon-btn"
          onClick={onReload}
          title="Reload"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
        >
          <RefreshCw size={12} />
          <span>Reload</span>
        </button>
        <button
          type="button"
          className="tool-icon-btn"
          onClick={() => openExternal(url).catch((err) => console.error('Could not open the browser:', err))}
          title="Open in your browser"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
        >
          <ExternalLink size={12} />
          <span>Browser</span>
        </button>
      </div>
    </>
  );
}

export default KovaPagesToolbar;
