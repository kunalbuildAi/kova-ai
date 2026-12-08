import React, { useState } from 'react';
import { Folder, Clock, Layers, ArrowRight, Sparkles } from 'lucide-react';

/**
 * First screen of the app: pick a project, then the workbench opens on it.
 */
export function StartScreen({ projects = [], onOpenProject, onCreateProject, loading = false }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || busy || !onCreateProject) return;
    setBusy(true);
    setError('');
    try {
      await onCreateProject(name.trim());
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      <header className="flex items-center gap-3 border-b border-white/10 px-8 py-5">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-semibold text-emerald-300">
          <Sparkles className="size-4" />
          <span>KOVA</span>
        </div>
        <span className="text-xs text-zinc-500">Autonomous Website Builder</span>
      </header>

      <main className="flex-1 px-8 py-10">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-2xl font-bold tracking-tight">Choose a project</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pick the site you want to work on, or create a new one. You can switch projects later from the sidebar.
          </p>

          <form onSubmit={submit} className="mt-6 flex flex-col gap-2 sm:flex-row">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New project name, e.g. Acme Coffee Site"
              className="flex-1 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim() || busy}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
            >
              {busy ? 'Creating…' : 'Create project'}
            </button>
          </form>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}


          {loading ? (
            <p className="mt-10 text-sm text-zinc-500">Finding your projects…</p>
          ) : projects.length === 0 ? (
            <p className="mt-10 text-sm text-zinc-500">No projects yet. Create one above.</p>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="group flex flex-col rounded-2xl border border-white/10 bg-zinc-900/60 p-5 text-left backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-800 text-emerald-400">
                      <Folder className="size-4" />
                    </span>
                    <ArrowRight className="size-4 text-zinc-500 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                  </div>

                  <h2 className="mt-4 text-sm font-semibold text-white">{project.name}</h2>
                  <p className="mt-1 break-all font-mono text-[11px] text-zinc-500">{project.path}</p>

                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="size-3.5" />
                      {project.framework}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      {project.lastModified}
                    </span>
                  </div>

                  <span className="mt-5 inline-flex items-center justify-center rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors group-hover:bg-emerald-400">
                    Open project
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default StartScreen;
