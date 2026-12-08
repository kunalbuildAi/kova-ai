import React, { useEffect, useState } from 'react';
import { Check, Clock, Loader2, Sparkles } from 'lucide-react';

/**
 * Shown when a project has no Kova site yet: the starter templates Kova has, ready to use in one click.
 * Templates still being designed appear as placeholders, so the collection can grow without changing this screen.
 */

// Colours of each Kova style, for the thumbnails.
const STYLE = {
  obsidian: { bg: '#09090b', text: '#f4f4f5', accent: '#10b981', name: 'Obsidian' },
  daylight: { bg: '#ffffff', text: '#0f172a', accent: '#047857', name: 'Daylight' },
  editorial: { bg: '#faf7f2', text: '#1c1917', accent: '#9a3412', name: 'Editorial' },
  'midnight-amber': { bg: '#0b0a08', text: '#f5f5f4', accent: '#f59e0b', name: 'Midnight Amber' },
  noir: { bg: '#0a0a0a', text: '#f5f5f4', accent: '#e7e5e4', name: 'Noir' },
  linen: { bg: '#f6f5ef', text: '#1f2420', accent: '#3d6650', name: 'Linen' },
  bold: { bg: '#fffdf8', text: '#111111', accent: '#c2410c', name: 'Bold' },
};

// Templates in progress. They show as placeholders until they are built.
const PLANNED = [
  { id: 'restaurant', name: 'Restaurant', description: 'Menu, opening hours, booking and a photo-led hero.', theme: 'editorial' },
  { id: 'portfolio', name: 'Portfolio', description: 'A quiet showcase of your work, with a short about section.', theme: 'noir' },
  { id: 'event', name: 'Event', description: 'Date, place, schedule, tickets and a bright call to action.', theme: 'bold' },
  { id: 'wellness', name: 'Wellness studio', description: 'Classes, a calm palette and simple booking.', theme: 'linen' },
  { id: 'agency', name: 'Agency', description: 'Services, selected work and a contact form.', theme: 'daylight' },
];

function Thumbnail({ theme, title }) {
  const s = STYLE[theme] ?? STYLE.obsidian;
  return (
    <div className="flex h-28 flex-col justify-between rounded-lg p-3" style={{ background: s.bg, border: '1px solid rgba(255,255,255,0.08)' }} aria-hidden="true">
      <div className="flex items-center justify-between">
        <span className="h-1.5 w-10 rounded-full" style={{ background: s.text, opacity: 0.8 }} />
        <span className="h-1.5 w-6 rounded-full" style={{ background: s.text, opacity: 0.4 }} />
      </div>
      <div>
        <p className="text-sm font-semibold leading-tight" style={{ color: s.text }}>{title}</p>
        <span className="mt-2 inline-block h-4 w-16 rounded" style={{ background: s.accent }} />
      </div>
    </div>
  );
}

export function TemplateGallery({ onUse, busyId = null, error = '' }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/kova/templates', { cache: 'no-store' })
      .then((res) => res.json())
      .then((list) => {
        if (!cancelled && Array.isArray(list)) setTemplates(list);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const card = 'flex flex-col gap-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-4 text-left';

  return (
    <div className="h-full overflow-y-auto bg-zinc-950 p-6 text-zinc-300">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-400">Start a site</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Choose a template</h2>
        <p className="mb-6 mt-2 text-sm text-zinc-400">
          Each template is a complete, checked site you can change by clicking. Or describe your site in the chat, and Kova will build it.
        </p>

        {error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{error}</p>
        )}

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-zinc-400"><Loader2 size={15} className="animate-spin" /> Loading templates…</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <article key={t.id} className={card}>
                <Thumbnail theme={t.theme} title={t.name} />
                <div>
                  <h3 className="text-sm font-semibold text-white">{t.name}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{t.description}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">Style: {STYLE[t.theme]?.name ?? t.theme}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUse(t.id, t.name)}
                  disabled={busyId !== null}
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-all duration-300 hover:-translate-y-0.5 hover:bg-emerald-400 disabled:translate-y-0 disabled:opacity-40"
                >
                  {busyId === t.id ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Use this template
                </button>
              </article>
            ))}

            {PLANNED.map((t) => (
              <article key={t.id} className={`${card} opacity-70`} aria-label={`${t.name} template, coming soon`}>
                <Thumbnail theme={t.theme} title={t.name} />
                <div>
                  <h3 className="text-sm font-semibold text-white">{t.name}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{t.description}</p>
                </div>
                <span className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 px-3 py-2 text-xs text-zinc-500">
                  <Clock size={13} /> Coming soon
                </span>
              </article>
            ))}
          </div>
        )}

        <p className="mt-6 flex items-center gap-2 text-xs text-zinc-500">
          <Sparkles size={12} /> You can also start from a screenshot or the chat.
        </p>
      </div>
    </div>
  );
}

export default TemplateGallery;
