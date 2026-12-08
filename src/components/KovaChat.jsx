import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Square, RotateCcw, Copy, Check, ChevronDown, ChevronRight, Loader2, Settings2, Wand2, Eye, Crosshair, Pencil, AlertCircle, BrainCircuit, Sparkles, Plus, Download } from 'lucide-react';

/**
 * The Kova chat, in the style of ChatGPT and Claude: replies stream in word by word, the model's thinking is shown
 * separately, you can stop or retry, and the conversation is kept. It runs on whichever model you pick: a local
 * model in Ollama, or a free cloud model with your API key. When the talk is about a website, "Build this site"
 * turns it into a brief you can edit, and Kova builds it with live progress.
 */

const SUGGESTIONS = [
  'Build a website for my café in Porto',
  'What can Kova do for me?',
  'Help me plan a site for a yoga studio',
];
const KINDS = [
  ['local', 'Local place'],
  ['service', 'Service'],
  ['product', 'App or product'],
  ['shop', 'Shop'],
  ['creator', 'Writer or creator'],
];
const ACTIONS = [
  ['book', 'Book a visit or class'],
  ['buy', 'Buy something'],
  ['contact', 'Get in touch'],
  ['signup', 'Sign up or try it'],
  ['subscribe', 'Subscribe'],
  ['visit', 'Come and visit'],
];
const MOODS = [
  ['obsidian', 'Dark and sharp'],
  ['daylight', 'Light and clean'],
  ['editorial', 'Warm and editorial'],
  ['midnight-amber', 'Dark and warm'],
  ['noir', 'Black and white'],
  ['linen', 'Soft and natural'],
  ['bold', 'Bright and bold'],
];

const STORE_KEY = 'kova_chat_v2';
/** Words that mean "build me a site", so the chat prepares the brief straight after answering. */
const BUILD_INTENT = /\b(make|build|create|design|generate|need|want)\b[^.?!]{0,50}\b(site|website|web ?page|landing page|page|shop|store|online shop)\b|\b(site|website)\s+(for|about|like)\b/i;
/** "build me now", "ok build": go straight to the brief, with no model reply that could pretend to build. */
const BUILD_NOW = /^\s*((o+k+a*y*|yes|yep|yeah|sure|please)[\s,!.]*)?(build|make|create)( me| it| this| the site)?( now| it| please)?[\s!.]*$/i;
/** A yes after the brief card starts the build. */
/** What the chat says when someone asks it to write a whole site. A worker does that, through Kova's tools. */
const SITE_NOTE = 'Kova does not write whole sites in this chat. A worker writes the site through Kova’s tools, for example Claude Code. Start from a template for a checked starting point, or ask me about the design: colours, type, spacing and what makes a page look finished.';
const MODEL_KEY = 'kova_chat_model';

function loadStored(workspacePath) {
  try {
    const all = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    const list = Array.isArray(all[workspacePath || 'default']) ? all[workspacePath || 'default'] : [];
    // A reply that was still running when the app closed is marked stopped.
    return list.map((m) => (m.status === 'streaming' ? { ...m, status: 'stopped' } : m));
  } catch {
    return [];
  }
}

/* Chats are kept per workspace: a list of chats, each with its own messages. The newest chat is first. */
const BOOK_KEY = 'kova_chat_v3';
const MAX_CHATS = 50;

function newChatId() {
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** A chat's name: its first question, shortened. */
function chatTitle(messages) {
  const first = messages.find((m) => m.role === 'user' && m.text?.trim());
  return first ? first.text.trim().slice(0, 48) : 'New chat';
}

/** Brief and build cards from before the change are dropped, so an old card cannot start a build. A reply that was still running when the app closed is marked stopped. */
const LEGACY_KINDS = ['pending', 'brief', 'brief-done', 'build'];
function settle(messages) {
  return messages
    .filter((m) => !LEGACY_KINDS.includes(m.kind))
    .map((m) => (m.status === 'streaming' ? { ...m, status: 'stopped' } : m));
}

function readBook(workspacePath) {
  const key = workspacePath || 'default';
  try {
    const all = JSON.parse(localStorage.getItem(BOOK_KEY) || '{}');
    const book = all[key];
    if (book && Array.isArray(book.chats) && book.chats.length) {
      const chats = book.chats.map((c) => ({ ...c, messages: settle(Array.isArray(c.messages) ? c.messages : []) }));
      return { active: chats.some((c) => c.id === book.active) ? book.active : chats[0].id, chats };
    }
  } catch {
    /* unreadable: start from the single saved chat below */
  }
  // Chats saved before the chat list existed become the first chat in the list.
  const old = settle(loadStored(workspacePath));
  const chat = { id: newChatId(), title: chatTitle(old), updated: Date.now(), messages: old };
  return { active: chat.id, chats: [chat] };
}

function writeBook(workspacePath, book) {
  try {
    const all = JSON.parse(localStorage.getItem(BOOK_KEY) || '{}');
    all[workspacePath || 'default'] = {
      active: book.active,
      chats: book.chats.slice(0, MAX_CHATS).map((c) => ({ ...c, messages: c.messages.slice(-80) })),
    };
    localStorage.setItem(BOOK_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable: the chats still work for this session */
  }
}

/** The chat as Markdown text: each question and answer in order. Build cards are left out. */
function chatAsMarkdown(title, messages) {
  const lines = [`# ${title}`, '', `Exported ${new Date().toLocaleString()}`, ''];
  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') continue;
    if (m.kind) continue;
    const text = (m.text || '').trim();
    if (!text) continue;
    lines.push(m.role === 'user' ? '**You**' : '**Kova**', '', text, '');
  }
  return lines.join('\n');
}

/* ---------- Text formatting: paragraphs, lists, headings, code and bold ---------- */

function inline(text, keyBase) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) => {
    const key = `${keyBase}-${i}`;
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[12px] text-emerald-200">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px] text-zinc-500">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            });
          }}
          className="inline-flex items-center gap-1 hover:text-white"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Markdown({ text }) {
  const parts = text.split(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g);
  const out = [];
  for (let i = 0; i < parts.length; i += 3) {
    const prose = parts[i] || '';
    prose.split(/\n\s*\n/).forEach((para, p) => {
      const lines = para.split('\n').filter((l) => l.trim() !== '');
      if (!lines.length) return;
      const key = `${i}-${p}`;
      if (lines.every((l) => /^\s*[-*] /.test(l))) {
        out.push(
          <ul key={key} className="list-disc space-y-1 pl-5">
            {lines.map((l, n) => <li key={n}>{inline(l.replace(/^\s*[-*] /, ''), `${key}-${n}`)}</li>)}
          </ul>,
        );
      } else if (lines.every((l) => /^\s*\d+[.)] /.test(l))) {
        out.push(
          <ol key={key} className="list-decimal space-y-1 pl-5">
            {lines.map((l, n) => <li key={n}>{inline(l.replace(/^\s*\d+[.)] /, ''), `${key}-${n}`)}</li>)}
          </ol>,
        );
      } else if (/^#{1,3} /.test(lines[0]) && lines.length === 1) {
        out.push(
          <p key={key} className="text-[15px] font-semibold text-white">
            {inline(lines[0].replace(/^#{1,3} /, ''), key)}
          </p>,
        );
      } else {
        out.push(
          <p key={key} className="whitespace-pre-wrap">
            {inline(lines.join('\n'), key)}
          </p>,
        );
      }
    });
    if (parts[i + 2] !== undefined) out.push(<CodeBlock key={`code-${i}`} language={parts[i + 1]} code={parts[i + 2].replace(/\n$/, '')} />);
  }
  return <div className="space-y-3 text-[14px] leading-relaxed text-zinc-200">{out}</div>;
}

/* ---------- One message ---------- */

function Thinking({ text, live }) {
  const [open, setOpen] = useState(live);
  useEffect(() => {
    if (!live) setOpen(false);
  }, [live]);
  if (!text) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-950/60">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2 text-xs text-zinc-400 hover:text-zinc-200">
        <span className="flex items-center gap-2">
          <BrainCircuit size={13} className="text-emerald-400" /> {live ? 'Thinking…' : 'Thought process'}
        </span>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>
      {open && <div className="max-h-48 overflow-y-auto whitespace-pre-wrap border-t border-white/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-zinc-500">{text}</div>}
    </div>
  );
}

function BriefCard({ brief, guessed = [], onBuild, onCancel, busy }) {
  const [draft, setDraft] = useState(brief);
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const field = 'mt-1 w-full rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-[13px] text-white focus:border-emerald-500/60 focus:outline-none';
  return (
    <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
      <p className="text-sm font-semibold text-white">Site brief</p>
      <p className="text-xs text-zinc-400">Kova wrote this from the chat. Check it, change anything, then build.</p>
      {guessed.length > 0 && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-amber-200">
          The chat did not say the {guessed.join(', ')}, so Kova guessed. Change it below if it is wrong.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-zinc-400">Name<input className={field} value={draft.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label className="text-xs text-zinc-400">Kind of site
          <select className={field} value={draft.kind} onChange={(e) => set('kind', e.target.value)}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="text-xs text-zinc-400 sm:col-span-2">What it is<input className={field} value={draft.what} onChange={(e) => set('what', e.target.value)} /></label>
        <label className="text-xs text-zinc-400 sm:col-span-2">Who it is for<input className={field} value={draft.audience} onChange={(e) => set('audience', e.target.value)} /></label>
        <label className="text-xs text-zinc-400">Main action
          <select className={field} value={draft.action} onChange={(e) => set('action', e.target.value)}>{ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="text-xs text-zinc-400">Mood
          <select className={field} value={draft.mood} onChange={(e) => set('mood', e.target.value)}>{MOODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="text-xs text-zinc-400 sm:col-span-2">Facts to use (hours, prices, address; one per line)
          <textarea className={`${field} min-h-[72px]`} value={draft.details || ''} onChange={(e) => set('details', e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !draft.name?.trim() || !draft.what?.trim() || !draft.audience?.trim()} onClick={() => onBuild(draft)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40">
          <Wand2 size={13} /> Build this site
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:border-white/25">Not now</button>
      </div>
    </div>
  );
}

function BuildCard({ build, onUpdate, onOpenPages }) {
  // Polls the build job until it finishes, and reports its progress into the chat.
  // The latest update function is kept in a ref so the timer is not restarted on every render.
  const updateRef = useRef(onUpdate);
  updateRef.current = onUpdate;
  const openRef = useRef(onOpenPages);
  openRef.current = onOpenPages;
  // The last draft shown in the preview, so each new section opens once.
  const shownDraft = useRef(0);
  useEffect(() => {
    if (!build.jobId || build.status !== 'running') return undefined;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/kova/studio/build/${build.jobId}`, { cache: 'no-store' });
        const job = await res.json();
        if (!res.ok) return updateRef.current({ status: 'failed', error: job.message });
        updateRef.current({ steps: job.steps, status: job.status, slug: job.slug, draft: job.draft, summary: job.summary, error: job.error, model: job.model, writer: job.provider });
        // A section was saved as a draft: show the page in the preview, so the person sees it growing.
        if (job.slug && job.draft && job.draft !== shownDraft.current) {
          shownDraft.current = job.draft;
          openRef.current(`/kova/${job.slug}?v=${job.draft}`);
        }
      } catch {
        /* keep polling */
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [build.jobId, build.status]);

  const done = build.status === 'done';
  // Running time, so a long build is visibly alive.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (build.status !== 'running') return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [build.status]);
  const started = build.startedAt || now;
  const minutes = Math.floor((now - started) / 60000);
  const seconds = String(Math.floor(((now - started) / 1000) % 60)).padStart(2, '0');
  const stop = async () => {
    if (!build.jobId) return;
    await fetch(`/api/kova/studio/build/${build.jobId}`, { method: 'DELETE' }).catch(() => {});
    updateRef.current({ status: 'failed', error: 'Stopped by you. Nothing was saved.' });
  };
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-white">
          {done ? `${build.name} is ready` : build.status === 'failed' ? 'The build stopped' : `Building ${build.name}…`}
        </p>
        {build.status === 'running' && (
          <button type="button" onClick={stop} className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:border-red-400/50 hover:text-red-300">
            Stop
          </button>
        )}
      </div>
      {build.status === 'running' && (
        <p className="text-xs text-zinc-500">
          Running {minutes > 0 ? `${minutes} min ` : ''}{seconds} s.{' '}
          {build.slug && build.draft
            ? `Draft saved with ${build.draft} section${build.draft === 1 ? '' : 's'} so far, and shown in the preview. `
            : 'The first section will appear in the preview as soon as it is written. '}
          Each finished section is saved to Kova Dashboard as a draft. The site is checked when every section is done.
        </p>
      )}
      {build.status === 'running' && build.slug && build.draft > 0 && (
        <button type="button" onClick={() => onOpenPages(`/kova/${build.slug}?v=${build.draft}`)} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-white/25"><Eye size={13} /> Open the draft</button>
      )}
      {build.steps?.length > 0 && (
        <ol className="space-y-1.5 text-xs">
          {build.steps.map((s) => (
            <li key={s.id} className="flex items-start gap-2">
              <span className={`mt-0.5 ${s.status === 'done' ? 'text-emerald-400' : s.status === 'skipped' ? 'text-zinc-600' : 'text-sky-400'}`}>
                {s.status === 'done' ? <Check size={13} /> : s.status === 'skipped' ? '–' : <Loader2 size={13} className="animate-spin" />}
              </span>
              <span className="text-zinc-300">{s.label}{s.note ? <span className="block text-zinc-500">{s.note}</span> : null}</span>
            </li>
          ))}
        </ol>
      )}
      {done && build.slug && (
        <>
          <p className="text-xs text-zinc-400">
            Design check: {build.summary?.errors ?? 0} errors, {build.summary?.warnings ?? 0} warnings. Saved to Kova Dashboard.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onOpenPages(`/kova/${build.slug}`)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"><Eye size={13} /> View</button>
            <button type="button" onClick={() => onOpenPages(`/kova/${build.slug}?inspect=1`)} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-white/25"><Crosshair size={13} /> Inspect and change</button>
            <button type="button" onClick={() => onOpenPages(`/kova/${build.slug}/edit`)} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-white/25"><Pencil size={13} /> Editor</button>
          </div>
        </>
      )}
      {build.status === 'failed' && <p className="text-xs text-red-400">{build.error}</p>}
    </div>
  );
}

function Message({ m, index, onRetry, onCopy, copied, onBuild, onCancelBrief, busy, onOpenPages, onUpdateBuild }) {
  const isUser = m.role === 'user';
  if (m.kind === 'pending') return null;
  if (m.kind === 'build') {
    return (
      <div className="px-1">
        <BuildCard build={m} onOpenPages={onOpenPages} onUpdate={(patch) => onUpdateBuild(m.id, patch)} />
      </div>
    );
  }
  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : ''}`}>
      <div className={`min-w-0 max-w-[92%] ${isUser ? 'rounded-2xl bg-zinc-800/80 px-4 py-2.5' : 'flex-1 px-1'}`}>
        {!isUser && m.thinking && <div className="mb-3"><Thinking text={m.thinking} live={m.status === 'streaming' && !m.text} /></div>}
        {isUser ? (
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-zinc-100">{m.text}</p>
        ) : m.text ? (
          <Markdown text={m.text} />
        ) : m.status === 'streaming' ? (
          <p className="flex items-center gap-2 text-sm text-zinc-400"><Loader2 size={14} className="animate-spin text-emerald-400" /> Writing…</p>
        ) : null}
        {m.status === 'stopped' && <p className="mt-2 text-xs text-zinc-500">Stopped.</p>}
        {m.status === 'error' && (
          <p role="alert" className="mt-2 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-2.5 text-xs text-red-300">
            <AlertCircle size={14} className="mt-0.5 shrink-0" /> {m.error}
          </p>
        )}
        {!isUser && m.status !== 'streaming' && m.text && (
          <div className="mt-2 flex gap-1">
            <button type="button" onClick={() => onCopy(m.id, m.text)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-white/5 hover:text-zinc-200">
              {copied === m.id ? <Check size={12} /> : <Copy size={12} />} {copied === m.id ? 'Copied' : 'Copy'}
            </button>
            {index === onRetry.lastIndex && (
              <button type="button" onClick={onRetry.run} disabled={busy} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-white/5 hover:text-zinc-200 disabled:opacity-40">
                <RotateCcw size={12} /> Try again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- The chat ---------- */

export function KovaChat({ workspacePath, siteUrl, onOpenPages }) {
  const [book, setBook] = useState(() => readBook(workspacePath));
  const [messages, setMessages] = useState(() => {
    const active = book.chats.find((c) => c.id === book.active) ?? book.chats[0];
    return active ? active.messages : [];
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState([]);
  const [selection, setSelection] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(MODEL_KEY) || 'null');
    } catch {
      return null;
    }
  });
  const [loadingModel, setLoadingModel] = useState(null);
  const [loadNote, setLoadNote] = useState('');
  const [copied, setCopied] = useState(null);
  const messagesRef = useRef(messages);
  const abortRef = useRef(null);
  const endRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    messagesRef.current = messages;
    // The active chat follows its messages. Saved as it streams, so a reply survives a reload;
    // an unfinished one is marked stopped when it loads again.
    setBook((b) => {
      const index = b.chats.findIndex((c) => c.id === b.active);
      if (index < 0) return b;
      const chats = b.chats.slice();
      chats[index] = { ...chats[index], messages, title: chatTitle(messages), updated: Date.now() };
      return { ...b, chats };
    });
  }, [messages]);

  useEffect(() => {
    writeBook(workspacePath, book);
  }, [book, workspacePath]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, busy]);

  const refreshProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/kova/providers', { cache: 'no-store' });
      const body = await res.json();
      if (res.ok) setProviders(body.providers);
    } catch {
      /* try again on the next focus */
    }
  }, []);

  useEffect(() => {
    refreshProviders();
  }, [refreshProviders]);

  // Pick a model: the saved one if it still works, else the first ready model (a local one first).
  const ready = providers.filter((p) => p.available);
  const current = (() => {
    const pick = (provider, model) => (provider && model ? { provider, model } : null);
    const saved = selection && providers.find((p) => p.id === selection.provider);
    if (saved && saved.available && (saved.models.includes(selection.model) || saved.id === 'local')) return pick(saved.id, selection.model);
    const first = ready[0];
    return first ? pick(first.id, first.defaultModel) : null;
  })();
  const currentProvider = providers.find((p) => p.id === current?.provider);
  const currentLoaded = current?.provider === 'local' ? currentProvider?.loaded?.includes(current.model) : true;

  const choose = (value) => {
    const [provider, ...rest] = value.split('::');
    const next = { provider, model: rest.join('::') };
    setSelection(next);
    try {
      localStorage.setItem(MODEL_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  const loadSelected = async () => {
    if (!current || current.provider !== 'local') return;
    setLoadingModel(current.model);
    setLoadNote('Loading into memory. This can take a minute or two…');
    try {
      const res = await fetch('/api/kova/providers/local/load', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: current.model }) });
      const job = await res.json();
      if (!res.ok) throw new Error(job.message || 'Could not load the model.');
      let state = job;
      while (state.state === 'loading') {
        await new Promise((r) => setTimeout(r, 2500));
        const poll = await fetch(`/api/kova/providers/local/load/${job.id}`, { cache: 'no-store' });
        state = await poll.json();
        if (!poll.ok) break;
      }
      setLoadNote(state.state === 'loaded' ? 'Loaded. Ready to chat.' : state.message || 'The model did not load.');
      await refreshProviders();
    } catch (error) {
      setLoadNote(error.message);
    } finally {
      setLoadingModel(null);
    }
  };

  const updateMessage = (id, patch) => setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)));

  // One streamed reply. `history` is what the model sees; the reply appears live in the assistant message.
  const streamReply = async (history, assistantId) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    let answer = '';
    try {
      const res = await fetch('/api/kova/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, provider: current.provider, model: current.model }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'The chat could not start.');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let failure = null;
      readLoop: while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let end;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const event = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const line = event.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          const data = JSON.parse(line.slice(5));
          if (data.error) {
            failure = data.error;
            break readLoop;
          }
          if (data.d) {
            answer += data.d;
            updateMessage(assistantId, (m) => ({ text: m.text + data.d }));
          }
          if (data.r) updateMessage(assistantId, (m) => ({ thinking: m.thinking + data.r }));
        }
      }
      if (failure) updateMessage(assistantId, { status: 'error', error: failure });
      else updateMessage(assistantId, { status: 'done' });
    } catch (error) {
      if (controller.signal.aborted) updateMessage(assistantId, { status: 'stopped' });
      else updateMessage(assistantId, { status: 'error', error: error.message || 'Something went wrong.' });
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
    return answer;
  };

  const historyFor = (list) =>
    list
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.kind && (m.role === 'user' || m.text.trim()))
      .slice(-30)
      .map((m) => ({ role: m.role, content: m.text }));

  const send = (text) => {
    const clean = (text ?? input).trim();
    if (!clean || busy) return;
    if (!current) return setLoadNote('Pick a model first. Load one in Ollama, or add a free API key in Models & keys.');
    setInput('');
    const user = { id: `u-${Date.now()}`, role: 'user', text: clean };
    // Kova does not write whole sites in this chat. A worker writes the site through Kova's tools.
    if (BUILD_INTENT.test(clean) || BUILD_NOW.test(clean)) {
      const note = { id: `a-${Date.now()}`, role: 'assistant', text: SITE_NOTE, status: 'done' };
      setMessages([...messagesRef.current, user, note]);
      return;
    }
    const assistant = { id: `a-${Date.now()}`, role: 'assistant', text: '', thinking: '', status: 'streaming' };
    const next = [...messagesRef.current, user, assistant];
    setMessages(next);
    streamReply(historyFor([...messagesRef.current, user]), assistant.id);
  };

  const retry = () => {
    if (busy || !current) return;
    const list = messagesRef.current;
    const lastUser = [...list].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const trimmed = list.slice(0, list.lastIndexOf(lastUser) + 1);
    const assistant = { id: `a-${Date.now()}`, role: 'assistant', text: '', thinking: '', status: 'streaming' };
    setMessages([...trimmed, assistant]);
    streamReply(historyFor(trimmed), assistant.id);
  };

  const stop = () => abortRef.current?.abort();

  const copy = (id, text) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1400);
    });
  };

  // A new chat starts empty. An empty chat that was left is dropped, so the list does not fill with blanks.
  const newChat = () => {
    if (busy) return;
    const chat = { id: newChatId(), title: 'New chat', updated: Date.now(), messages: [] };
    setBook((b) => ({
      active: chat.id,
      chats: [chat, ...b.chats.filter((c) => c.id !== b.active || c.messages.length > 0)].slice(0, MAX_CHATS),
    }));
    setMessages([]);
    setInput('');
  };

  const switchChat = (id) => {
    if (busy || id === book.active) return;
    const next = book.chats.find((c) => c.id === id);
    if (!next) return;
    setBook((b) => ({ ...b, active: id }));
    setMessages(next.messages);
    setInput('');
  };

  const exportChat = () => {
    const active = book.chats.find((c) => c.id === book.active);
    const title = active ? chatTitle(messages) : 'Kova chat';
    const body = chatAsMarkdown(title, messages);
    const url = URL.createObjectURL(new Blob([body], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'kova-chat'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const lastIndex = messages.length - 1;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Chats: start a new one, reopen an earlier one, or save this one as a Markdown file */}
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <button
          type="button"
          onClick={newChat}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-white/25 disabled:opacity-40"
        >
          <Plus size={13} aria-hidden="true" /> New chat
        </button>
        <select
          aria-label="Chats"
          value={book.active}
          onChange={(e) => switchChat(e.target.value)}
          disabled={busy}
          className="min-w-0 max-w-[40%] truncate rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none disabled:opacity-40"
        >
          {book.chats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={exportChat}
          disabled={!messages.some((m) => m.role === 'user')}
          aria-label="Export this chat as Markdown"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-white/25 disabled:opacity-40"
        >
          <Download size={13} aria-hidden="true" /> Export
        </button>
      </div>
      {/* Model picker */}
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <select
          aria-label="Model"
          value={current ? `${current.provider}::${current.model}` : ''}
          onChange={(e) => choose(e.target.value)}
          onFocus={refreshProviders}
          className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/60 focus:outline-none"
        >
          {!current && <option value="">No model ready</option>}
          {providers.map((p) => (
            <optgroup key={p.id} label={p.name}>
              {(p.available ? p.models : []).map((m) => (
                <option key={`${p.id}::${m}`} value={`${p.id}::${m}`}>
                  {m.split('/').pop()}{p.id === 'local' ? (p.loaded.includes(m) ? '  · loaded' : '  · not loaded') : ''}
                </option>
              ))}
              {!p.available && <option disabled value={`${p.id}::none`}>{p.note}</option>}
            </optgroup>
          ))}
        </select>
        {current?.provider === 'local' && !currentLoaded && (
          <button type="button" onClick={loadSelected} disabled={loadingModel !== null} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40">
            {loadingModel ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Load model
          </button>
        )}
        <button type="button" onClick={() => onOpenPages(`${siteUrl}/kova/models`)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-white/25">
          <Settings2 size={12} /> Models &amp; keys
        </button>
      </div>
      {loadNote && (
        <p className="border-b border-white/10 bg-zinc-900/60 px-3 py-1.5 text-[11px] text-zinc-400" role="status">
          {loadNote}
        </p>
      )}

      {/* Conversation */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div>
              <p className="text-lg font-semibold text-white">What would you like to build?</p>
              <p className="mt-1 text-sm text-zinc-400">Ask anything about your site, or describe it. Kova will ask what it needs to know.</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:border-emerald-500/40 hover:text-white">
                  {s}
                </button>
              ))}
            </div>
            {!current && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
                No model is ready yet. Load one in Ollama, or add a free API key in{' '}
                <button type="button" onClick={() => onOpenPages(`${siteUrl}/kova/models`)} className="underline">Models &amp; keys</button>.
              </p>
            )}
          </div>
        )}
        {messages.map((m, index) => (
          <Message
            key={m.id}
            m={m}
            index={index}
            onRetry={{ lastIndex, run: retry }}
            copied={copied}
            onCopy={copy}
            busy={busy}
            onOpenPages={(path) => onOpenPages(`${siteUrl}${path}`)}
            onUpdateBuild={(id, patch) => updateMessage(id, patch)}
          />
        ))}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-white/10 p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-zinc-950 p-2 focus-within:border-emerald-500/50">
          <textarea
            ref={textRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
              if (e.key === 'Escape' && busy) stop();
            }}
            rows={1}
            placeholder={current ? 'Message Kova…  (Enter to send, Shift+Enter for a new line)' : 'Load a model or add a key in Models & keys first'}
            aria-label="Message Kova"
            className="max-h-40 min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none"
            style={{ fieldSizing: 'content' }}
          />
          {busy ? (
            <button type="button" onClick={stop} aria-label="Stop" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 text-zinc-200 hover:border-white/30">
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button type="button" onClick={() => send()} disabled={!input.trim() || !current} aria-label="Send" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-30">
              <Send size={15} />
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center justify-end gap-2">
          <span className="text-[11px] text-zinc-600">{current ? `${current.model.split('/').pop()}` : ''}</span>
        </div>
      </div>
    </div>
  );
}
