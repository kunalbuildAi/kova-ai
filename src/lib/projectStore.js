// Project list shared by the start screen and the Projects panel.
// Paths are built from the project root that the app finds on this machine (see the `project_root` command),
// so nothing here depends on a user name or drive layout.

import { invoke } from './platform';

const KEY = 'kova_projects';

export function buildDefaultProjects(root) {
  const base = String(root).replace(/[\\/]+$/, '');
  return [
    {
      id: 'kova-main',
      name: 'Kova site',
      path: `${base}\\frontend`,
      framework: 'Next.js 15 (App Router)',
      archetype: 'Obsidian High-Tech',
      accentColor: '#10b981',
      lastModified: 'Just now',
      componentsCount: 14,
      active: true,
    },
  ];
}

export function loadSavedProjects() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(list) && list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

/** The project list saved in the Kova folder, shared by the browser and Kova Desktop. */
export async function loadSharedProjects() {
  try {
    const list = await invoke('projects_load');
    return Array.isArray(list) && list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

export function saveProjects(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable: the shared copy below still keeps it.
  }
  invoke('projects_save', { list }).catch(() => {
    // Kova not reachable: the list still works for this session.
  });
}

// One project record, used by both the start page and the Projects panel.
export function buildProjectRecord(name, path, template = 'obsidian-saas') {
  const luxury = template === 'luxury';
  return {
    id: `proj-${Date.now()}`,
    name: name.trim(),
    path,
    framework: 'Next.js 15 (App Router)',
    archetype: luxury ? 'Luxury Editorial' : 'Obsidian High-Tech',
    accentColor: luxury ? '#d4af37' : '#10b981',
    lastModified: 'Just now',
    componentsCount: 1,
    active: false,
  };
}
