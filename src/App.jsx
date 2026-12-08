import React, { useState, useEffect, useRef } from 'react';
import { invoke, setWindowSize } from './lib/platform';
import { 
  Sparkles, Terminal, Globe, RefreshCw, Smartphone, Tablet, Monitor, 
  Send, Layers, Server, Cpu, Database, CheckCircle2, AlertCircle, FileCode, Play, Bot,
  ChevronDown, ChevronRight, BrainCircuit, Activity, Wrench, ShieldCheck, X, Link, Radio,
  Zap, Code2, Check, Settings, ExternalLink, Download, GitCompare, Eye, SlidersHorizontal,
  Folder, Wand2, Crosshair, Copy
} from 'lucide-react';
import './App.css';

import { SLASH_COMMANDS, matchSlashCommands } from './lib/slashCommands';
import { SlashCommandMenu } from './components/SlashCommandMenu';
import { CodeCanvas } from './components/CodeCanvas';
import { DiffViewer } from './components/DiffViewer';
import { WordPressBridge } from './components/WordPressBridge';
import { TerminalDrawer } from './components/TerminalDrawer';
import { ProjectsManagerModal } from './components/ProjectsManagerModal';
import { buildDefaultProjects, buildProjectRecord, loadSavedProjects, loadSharedProjects, saveProjects } from './lib/projectStore';
import { StartScreen } from './components/StartScreen';
import { AppSettingsModal } from './components/AppSettingsModal';
import { KovaPagesToolbar, KOVA_PAGES_HOME, KOVA_SITE } from './components/KovaPagesPane';
import { KovaChat } from './components/KovaChat';
import { TemplateGallery } from './components/TemplateGallery';
import { projectFiles } from './components/FilesBrowser';
import { AppSidebar } from './components/AppSidebar';
import { ImportHubModal } from './components/ImportHubModal';
import { WordPressConnectModal } from './components/WordPressConnectModal';
import { ComposerPlusMenu } from './components/ComposerPlusMenu';
import { SuggestionChips } from './components/SuggestionChips';
import { FilesBrowser } from './components/FilesBrowser';
import { FileJumpOverlay } from './components/FileJumpOverlay';
import { SaveTray } from './components/SaveTray';
import { ConnectDatastoreModal } from './components/ConnectDatastoreModal';
import { WriteFileCard, EditFileCard, ShellCard, TodoCard, RuntimeErrorCard } from './components/toolCards';

const DEFAULT_WORKSPACE = '';

// Active Next.js components on the live homepage
const ACTIVE_COMPONENTS = {
  footer: {
    path: 'src/components/landing/kova/KovaFooter.tsx',
    name: 'KovaFooter',
    fallbackPath: 'src/components/Footer.jsx'
  },
  nav: {
    path: 'src/components/landing/kova/KovaNav.tsx',
    name: 'KovaNav',
    fallbackPath: 'src/components/landing/Navbar.tsx'
  },
  navbar: {
    path: 'src/components/landing/kova/KovaNav.tsx',
    name: 'KovaNav',
    fallbackPath: 'src/components/landing/Navbar.tsx'
  },
  header: {
    path: 'src/components/landing/kova/KovaNav.tsx',
    name: 'KovaNav',
    fallbackPath: 'src/components/landing/Navbar.tsx'
  },
  hero: {
    path: 'src/components/landing/kova/KovaHero.tsx',
    name: 'KovaHero',
    fallbackPath: 'src/components/Hero.jsx'
  },
  features: {
    path: 'src/components/landing/kova/KovaFeatures.tsx',
    name: 'KovaFeatures',
    fallbackPath: 'src/components/FeatureBento.jsx'
  },
  bento: {
    path: 'src/components/landing/kova/KovaFeatures.tsx',
    name: 'KovaFeatures',
    fallbackPath: 'src/components/FeatureBento.jsx'
  },
  pricing: {
    path: 'src/components/landing/kova/KovaPricing.tsx',
    name: 'KovaPricing'
  },
  faq: {
    path: 'src/components/landing/kova/KovaFaq.tsx',
    name: 'KovaFaq'
  },
  workflow: {
    path: 'src/components/landing/kova/KovaWorkflow.tsx',
    name: 'KovaWorkflow'
  },
  cta: {
    path: 'src/components/landing/kova/KovaCta.tsx',
    name: 'KovaCta'
  },
  benchmark: {
    path: 'src/components/landing/kova/KovaBenchmark.tsx',
    name: 'KovaBenchmark'
  },
  page: {
    path: 'src/app/page.tsx',
    name: 'HomePage'
  },
  home: {
    path: 'src/app/page.tsx',
    name: 'HomePage'
  }
};

function CodeBlockView({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="message-code-block">
      <div className="code-block-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <FileCode size={12} style={{ color: 'var(--accent-emerald)' }} />
          <span>{language || 'code'}</span>
        </div>
        <button className="code-copy-btn" onClick={handleCopy} title="Copy code">
          {copied ? <><Check size={11} style={{ color: 'var(--accent-emerald)' }} /> Copied</> : <><Copy size={11} /> Copy</>}
        </button>
      </div>
      <pre className="code-block-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedMessage({ text }) {
  if (!text) return null;

  const parts = [];
  const regex = /```([a-zA-Z0-9_\-]+)?\s*([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    parts.push({
      type: 'code',
      language: match[1] || 'plaintext',
      content: match[2]?.trim() || ''
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', content: text.slice(lastIndex) });
  }

  if (parts.length === 0) {
    return <div className="bubble-body" style={{ whiteSpace: 'pre-wrap' }}>{text}</div>;
  }

  return (
    <div className="bubble-body">
      {parts.map((part, idx) => {
        if (part.type === 'code') {
          return <CodeBlockView key={idx} language={part.language} code={part.content} />;
        }
        return (
          <div key={idx} className="bubble-text-segment" style={{ whiteSpace: 'pre-wrap' }}>
            {part.content}
          </div>
        );
      })}
    </div>
  );
}

export function App() {
  // Selected engine: prefix defines runtime ('opencode', 'claude', 'codex', 'lmstudio', 'ollama')
  const [selectedEngine, setSelectedEngine] = useState('kova:default');
  
  // CLI & Service states
  const [kovaReady, setKovaReady] = useState(false);
  const [wpOnline, setWpOnline] = useState(false);
  const [showEngineModal, setShowEngineModal] = useState(false);
  const [isProbing, setIsProbing] = useState(false);

  // Workbench Stages: 'pages' | 'preview' | 'code' | 'diff' | 'wp' | 'terminal'
  const [activeTab, setActiveTab] = useState('preview');
  const [recentFilesModified, setRecentFilesModified] = useState([
    'src/components/landing/kova/KovaFooter.tsx',
    'src/app/page.tsx'
  ]);

  // Projects & Settings & Magic Modal states
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showImportHubModal, setShowImportHubModal] = useState(false);
  const [importHubInitialTab, setImportHubInitialTab] = useState('wp');
  const [showWordPressModal, setShowWordPressModal] = useState(false);
  const [showFileJump, setShowFileJump] = useState(false);
  const [showDatastoreModal, setShowDatastoreModal] = useState(false);
  const [leftRailTab, setLeftRailTab] = useState('chat'); // 'chat' | 'files'
  const [dirtyFilesCount, setDirtyFilesCount] = useState(0);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => localStorage.getItem('kova_auto_save') !== 'false');
  const [currentProjectName, setCurrentProjectName] = useState('Kova AI Flagship');

  // Global Keyboard Shortcuts (Ctrl+P for File Jump, Ctrl+S for Save)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        setShowFileJump(prev => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        setDirtyFilesCount(0);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Listen for Krikkit global dispatch events
  useEffect(() => {
    const handleOpenHub = (e) => {
      const tab = e?.detail?.tab || 'wp';
      setImportHubInitialTab(tab);
      setShowImportHubModal(true);
    };
    const handleOpenWp = () => {
      setShowWordPressModal(true);
    };
    window.addEventListener('lab-import-hub-open', handleOpenHub);
    window.addEventListener('lab-wordpress-connect-open', handleOpenWp);
    return () => {
      window.removeEventListener('lab-import-hub-open', handleOpenHub);
      window.removeEventListener('lab-wordpress-connect-open', handleOpenWp);
    };
  }, []);

  // Slash commands state
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const [matchedCommands, setMatchedCommands] = useState([]);

  // Chat state
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      engine: 'Kova Universal Engine',
      text: "Describe the page you want: the business, who it is for, and what visitors should do. In the Kova site project, Kova builds it from its components, checks the design and opens it in the editor (Pages). Type / for commands.",
      thoughts: ["Multi-CLI agent wrapper initialized with automated disk file write loop."],
      toolCalls: [],
      stats: null
    }
  ]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [expandedThoughts, setExpandedThoughts] = useState({ 0: false });
  const [viewport, setViewport] = useState('desktop');
  // The Kova site project previews its Kova pages (the site's home page is this app itself).
  const [previewUrl, setPreviewUrl] = useState(`${KOVA_SITE}/kova`);
  // Kova pages (list, live pages and the visual editor), shown from the Kova site
  const [pagesUrl, setPagesUrl] = useState(KOVA_PAGES_HOME);
  const [pagesFrameKey, setPagesFrameKey] = useState(0);
  const openPages = (url = KOVA_PAGES_HOME) => {
    setPagesUrl(url);
    setPagesFrameKey((k) => k + 1);
    setActiveTab('pages');
  };
  const [workspacePath, setWorkspacePath] = useState(DEFAULT_WORKSPACE);
  const [projectChosen, setProjectChosen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectsReady, setProjectsReady] = useState(false);

  // Find the project folder on this machine, then load the saved project list
  useEffect(() => {
    let cancelled = false;
    invoke('project_root')
      .then(async (root) => {
        const shared = await loadSharedProjects();
        if (!cancelled) setProjects(shared || loadSavedProjects() || buildDefaultProjects(root));
      })
      .catch((err) => {
        console.error('Project folder not found:', err);
        if (!cancelled) setProjects(loadSavedProjects() || []);
      })
      .finally(() => {
        if (!cancelled) setProjectsReady(true);
      });
    return () => { cancelled = true; };
  }, []);

  // Starts a site from a template: creates the page in Kova Dashboard and opens it in the editor.
  const [templateBusy, setTemplateBusy] = useState(null);
  const [templateError, setTemplateError] = useState('');
  const useTemplate = async (templateId, templateName) => {
    setTemplateBusy(templateId);
    setTemplateError('');
    try {
      const slug = `${templateId}-${Date.now().toString(36).slice(-4)}`;
      const res = await fetch('/api/kova/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, title: templateName, template: templateId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || 'Could not create the site from this template.');
      openPages(`${KOVA_SITE}/kova/${slug}/edit`);
    } catch (error) {
      setTemplateError(error.message);
    } finally {
      setTemplateBusy(null);
    }
  };

  // The open project's files, for the quick file finder (Ctrl+P)
  const [jumpFiles, setJumpFiles] = useState([]);
  useEffect(() => {
    if (!showFileJump || !workspacePath) return;
    invoke('list_dir_files', { dirPath: workspacePath })
      .then((list) => setJumpFiles(projectFiles(list)))
      .catch(() => setJumpFiles([]));
  }, [showFileJump, workspacePath]);

  // The Kova site tells us which page its frame is showing
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== KOVA_SITE) return;
      const data = event.data;
      if (data && data.type === 'kova:location' && typeof data.href === 'string' && data.href.startsWith(KOVA_SITE + '/')) {
        setPagesUrl(data.href);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Keep the saved project list up to date
  useEffect(() => {
    if (projectsReady) saveProjects(projects);
  }, [projects, projectsReady]);

  // Draggable split: px width of the chat pane (persisted per browser)
  const [agentPaneWidth, setAgentPaneWidth] = useState(() => {
    try {
      return Number(localStorage.getItem('kova_agent_pane_width')) || 560;
    } catch {
      return 560;
    }
  });

  const startSplitDrag = (e) => {
    e.preventDefault();
    let latest = agentPaneWidth;
    const onMove = (ev) => {
      const max = Math.max(360, window.innerWidth - 76 - 420);
      latest = Math.min(max, Math.max(320, ev.clientX - 76));
      setAgentPaneWidth(latest);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      try { localStorage.setItem('kova_agent_pane_width', String(latest)); } catch { /* storage unavailable */ }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Resize the whole app window (Tauri)
  const applyWindowSize = async (width, height) => {
    try {
      await setWindowSize(width, height);
    } catch (err) {
      console.error('Window resize failed:', err);
    }
  };
  
  const iframeRef = useRef(null);
  const messagesEndRef = useRef(null);
  const composerTextareaRef = useRef(null);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating, statusNote]);

  // Check the Kova server and the WordPress connection
  const checkEngine = async () => {
    setIsProbing(true);
    try {
      setKovaReady(Boolean(await invoke('kova_engine_status')));
    } catch (e) {
      setKovaReady(false);
    } finally {
      setIsProbing(false);
    }

    try {
      const isLive = await invoke('check_wp_status');
      setWpOnline(Boolean(isLive));
    } catch (e) {
      setWpOnline(false);
    }
  };

  // Check on start, then every 8 seconds
  useEffect(() => {
    checkEngine();
    const interval = setInterval(checkEngine, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleReloadPreview = () => {
    if (iframeRef.current) {
      try {
        iframeRef.current.contentWindow?.location?.reload();
      } catch (e) {
        // Cross-origin fallback
      }
      const base = previewUrl.split('?')[0];
      setPreviewUrl(`${base}?t=${Date.now()}`);
    }
  };

  const toggleThought = (idx) => {
    setExpandedThoughts(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Export full project as ZIP to Downloads folder
  const handleExportZip = async () => {
    setStatusNote('Bundling Next.js project to ZIP…');
    try {
      const exportPath = await invoke('export_project_zip', { workspacePath });
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          engine: 'Export Packager',
          text: `📦 **Project Export Complete!**\n\nThe standalone Next.js 15 site has been compressed and saved to:\n\`${exportPath}\`\n\nReady to unzip and deploy anywhere (Vercel, Netlify, Cloudflare, VPS).`,
          thoughts: ["Excludes node_modules and .next build caches for optimal zip size."],
          toolCalls: [{ tool: 'export_zip', target: exportPath, status: 'saved to Downloads' }],
          stats: null
        }
      ]);
    } catch (e) {
      alert(`Export failed: ${e}`);
    } finally {
      setStatusNote('');
    }
  };

  // Handle typing in chat composer with slash command detection
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInput(val);
    if (val.startsWith('/')) {
      const matched = matchSlashCommands(val);
      setMatchedCommands(matched);
      setSlashMenuOpen(matched.length > 0);
      setSlashSelectedIndex(0);
    } else {
      setSlashMenuOpen(false);
    }
  };

  // Select / execute a slash command from the menu
  const applySlashCommand = (cmd) => {
    setSlashMenuOpen(false);
    if (!cmd) return;

    // Direct Workbench Actions
    if (cmd.action === 'open-diff') {
      setActiveTab('diff');
      setInput('');
      return;
    }
    if (cmd.action === 'open-code') {
      setActiveTab('code');
      setInput('');
      return;
    }
    if (cmd.action === 'open-preview') {
      setActiveTab('preview');
      setInput('');
      return;
    }
    if (cmd.action === 'open-terminal') {
      setActiveTab('terminal');
      setInput('');
      return;
    }
    if (cmd.action === 'open-wp') {
      setActiveTab('wp');
      setInput('');
      return;
    }
    if (cmd.action === 'open-projects') {
      setShowProjectsModal(true);
      setInput('');
      return;
    }
    if (cmd.action === 'open-settings') {
      setShowSettingsModal(true);
      setInput('');
      return;
    }
    if (cmd.action === 'export-zip') {
      setInput('');
      handleExportZip();
      return;
    }
    if (cmd.action === 'clear-chat') {
      setMessages([
        {
          role: 'assistant',
          engine: 'Kova Universal Engine',
          text: "Chat cleared. What would you like to build next?",
          thoughts: [],
          toolCalls: [],
          stats: null
        }
      ]);
      setInput('');
      return;
    }

    // Commands with prompt prefixes
    setInput(`${cmd.name} `);
    composerTextareaRef.current?.focus();
  };

  // Keyboard navigation for slash commands & enter to send
  const handleKeyDown = (e) => {
    if (slashMenuOpen && matchedCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashSelectedIndex(prev => (prev + 1) % matchedCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashSelectedIndex(prev => (prev - 1 + matchedCommands.length) % matchedCommands.length);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        applySlashCommand(matchedCommands[slashSelectedIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenuOpen(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (slashMenuOpen && matchedCommands.length > 0) {
        applySlashCommand(matchedCommands[slashSelectedIndex]);
      } else {
        handleSend();
      }
    }
  };

  // Resolve a model-supplied relative path to an absolute path INSIDE the workspace.
  // Returns null for absolute paths, drive letters, or any path that escapes the workspace.
  const resolveWorkspaceFile = (relPath) => {
    if (!workspacePath || !relPath) return null;
    const rel = String(relPath).replace(/\\/g, '/').replace(/^\.\//, '');
    if (rel.startsWith('/') || /^[a-zA-Z]:/.test(rel)) return null;
    const segments = rel.split('/').filter(s => s !== '' && s !== '.');
    if (segments.length === 0 || segments.includes('..')) return null;
    const root = workspacePath.replace(/\\/g, '/').replace(/\/+$/, '');
    const full = `${root}/${segments.join('/')}`;
    if (!full.startsWith(`${root}/`)) return null;
    return full.replace(/\//g, '\\');
  };

  // Extract file blocks from model output and write them directly to disk
  const extractAndApplyFiles = async (text, identifiedComp) => {
    const fileActions = [];
    
    // Pattern: ### Write: <path> ... ```lang\n<code>\n```
    const fileBlockRegex = /(?:###\s*(?:Write|File|Update|Create):\s*([^\n\r]+)|(?:\/\/|\/\*)\s*(?:File|Path):\s*([^\n\r*]+))\s*```(?:[a-zA-Z0-9_\-]+)?\s*([\s\S]*?)```/gi;
    
    let match;
    let foundExplicit = false;
    while ((match = fileBlockRegex.exec(text)) !== null) {
      foundExplicit = true;
      let rawPath = (match[1] || match[2] || '').trim();
      let content = match[3]?.trim();
      if (rawPath && content) {
        rawPath = rawPath.replace(/[`"':]/g, '').trim().replace(/\\/g, '/');

        // Write to the specified file, only if it resolves inside the workspace
        const fullPath = resolveWorkspaceFile(rawPath);
        if (!fullPath) {
          console.warn('Blocked file write outside workspace:', rawPath);
          fileActions.push({ tool: 'write_file', target: rawPath, status: 'blocked: path outside workspace' });
          continue;
        }
        try {
          await invoke('write_file_content', {
            filePath: fullPath,
            content
          });
          fileActions.push({ tool: 'write_file', target: rawPath, status: 'written to disk' });
          setRecentFilesModified(prev => Array.from(new Set([rawPath, ...prev])));

          // If the model wrote to 'src/components/Footer.jsx' or 'Footer.tsx', also sync into active 'src/components/landing/kova/KovaFooter.tsx'
          if (rawPath.toLowerCase().includes('footer') && !rawPath.includes('KovaFooter')) {
            const activePath = resolveWorkspaceFile('src/components/landing/kova/KovaFooter.tsx');
            if (activePath) {
              await invoke('write_file_content', {
                filePath: activePath,
                content
              });
            }
            fileActions.push({ tool: 'sync_component', target: 'src/components/landing/kova/KovaFooter.tsx', status: 'live rendered' });
          }
        } catch (e) {
          console.error("Write error:", e);
        }
      }
    }

    // Fallback if model only returned a ```jsx ... ``` or ```tsx ... ``` code block without ### Write:
    if (!foundExplicit) {
      const codeBlockRegex = /```(?:jsx|tsx|javascript|typescript|react)?\s*([\s\S]*?)```/gi;
      let codeMatch = codeBlockRegex.exec(text);
      if (codeMatch && codeMatch[1] && codeMatch[1].length > 40) {
        const code = codeMatch[1].trim();
        const targetRel = identifiedComp?.path || (text.toLowerCase().includes('footer') ? 'src/components/landing/kova/KovaFooter.tsx' : null);
        const fullPath = targetRel ? resolveWorkspaceFile(targetRel) : null;
        if (fullPath) {
          try {
            await invoke('write_file_content', {
              filePath: fullPath,
              content: code
            });
            fileActions.push({ tool: 'write_file', target: targetRel, status: 'written to disk' });
            setRecentFilesModified(prev => Array.from(new Set([targetRel, ...prev])));
          } catch (e) {
            console.error("Fallback write error:", e);
          }
        }
      }
    }

    return fileActions;
  };

  // The Kova site project builds pages from Kova components; other projects are code projects.
  const isKovaSite = /[\\/]frontend$/i.test(workspacePath || '');
  const getEngineDisplayLabel = () => (isKovaSite ? 'Kova · Site' : 'Kova · Chat');

  // Ask the Kova site's engine (through the desktop app, so it counts as this computer)
  const kovaSite = async (method, path, body) => {
    const raw = await invoke('kova_site', { method, path, body: body === undefined ? null : JSON.stringify(body) });
    const { status, body: text } = JSON.parse(raw);
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }
    if (status < 200 || status >= 300) throw new Error(data.message || `Kova site error (${status})`);
    return data;
  };

  // Build a page from the description, save it to Kova Dashboard, and open it in the editor
  const runPageEngine = async (prompt) => {
    const result = await kovaSite('POST', '/api/kova/engine/compose', { description: prompt.slice(0, 4000), save: true });
    const page = result.page;
    const report = result.report || {};
    const s = report.summary || {};
    const sections = (page.data?.content || []).map((block) => block.type).join(' → ');
    const lines = [
      `Built "${page.title}" at /kova/${page.slug} and saved it to Kova Dashboard.`,
      '',
      ...(report.source === 'ai' ? ['Copy written by Kova’s AI for this business.'] : []),
      ...(report.notes || []).map((note) => `• ${note}`),
      '',
      `Sections: ${sections}`,
      `Design check: ${s.errors ?? 0} errors, ${s.warnings ?? 0} warnings, ${s.tips ?? 0} tips.`,
      ...((report.applied || []).filter((line) => !line.startsWith('Cleaned:')).length
        ? ['Fixed automatically: ' + report.applied.filter((line) => !line.startsWith('Cleaned:')).join(' ')]
        : []),
      '',
      'It is open in the editor on the right. Change anything, then click Publish.',
    ];
    openPages(`${KOVA_SITE}/kova/${page.slug}/edit?built=1`);
    return { content: lines.join('\n') };
  };

  // Dispatch prompt to the respective engine CLI / runtime
  // Send one turn to Kova's own engine (the local Kova server). The project's Lab id is kept per folder.
  const kovaProjectKey = (path) => `kova_lab_project:${path || ''}`;
  const runKovaEngine = async (prompt) => {
    const history = messages
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim() !== '')
      .slice(-20)
      .map((m) => ({ role: m.role, content: m.text.slice(0, 20000) }));
    const body = { messages: [...history, { role: 'user', content: prompt.slice(0, 20000) }] };
    let saved = null;
    try { saved = localStorage.getItem(kovaProjectKey(workspacePath)); } catch (e) { /* storage unavailable */ }
    if (saved) body.project = saved;

    const raw = await invoke('kova_chat', { payload: JSON.stringify(body) });
    const data = JSON.parse(raw);
    if (data.project && data.project.uuid) {
      try { localStorage.setItem(kovaProjectKey(workspacePath), data.project.uuid); } catch (e) { /* storage unavailable */ }
    }
    return data;
  };

  const handleSend = async (overridePrompt = null) => {
    let userText = (typeof overridePrompt === 'string' ? overridePrompt : input).trim();
    if (!userText || isGenerating) return;

    if (typeof overridePrompt !== 'string') {
      setInput('');
    }
    setSlashMenuOpen(false);

    // Handle Slash Commands
    if (userText.startsWith('/')) {
      const parts = userText.split(' ');
      const cmdName = parts[0].toLowerCase();
      const rest = parts.slice(1).join(' ').trim();
      const foundCmd = SLASH_COMMANDS.find(c => c.name.toLowerCase() === cmdName);

      if (foundCmd) {
        // Direct Action Commands
        if (foundCmd.action === 'open-diff') { setActiveTab('diff'); return; }
        if (foundCmd.action === 'open-code') { setActiveTab('code'); return; }
        if (foundCmd.action === 'open-preview') { setActiveTab('preview'); return; }
        if (foundCmd.action === 'open-terminal') { setActiveTab('terminal'); return; }
        if (foundCmd.action === 'open-wp') { setActiveTab('wp'); return; }
        if (foundCmd.action === 'open-projects') { setShowProjectsModal(true); return; }
        if (foundCmd.action === 'open-settings') { setShowSettingsModal(true); return; }
        if (foundCmd.action === 'export-zip') { handleExportZip(); return; }
        if (foundCmd.action === 'clear-chat') {
          setMessages([
            {
              role: 'assistant',
              engine: 'Kova Universal Engine',
              text: "Chat cleared. What would you like to build next?",
              thoughts: [],
              toolCalls: [],
              stats: null
            }
          ]);
          return;
        }

        // Prefix prompt transformation
        if (foundCmd.prefixPrompt) {
          userText = `${foundCmd.prefixPrompt}${rest || 'Apply standard execution.'}`;
        }
      }
    }

    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setIsGenerating(true);

    const activeLabel = getEngineDisplayLabel();

    try {
      setStatusNote(isKovaSite ? '[Kova Engine] Building your page…' : '[Kova Engine] Working on your request…');
      const reply = isKovaSite ? await runPageEngine(userText) : await runKovaEngine(userText);
      const content = reply.content || '';
      const fileActions = isKovaSite ? [] : await extractAndApplyFiles(content, null);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          engine: activeLabel,
          text: content,
          thoughts: reply.thought ? [reply.thought] : [],
          toolCalls: fileActions,
          stats: null
        }
      ]);

      // Hot reload the Next.js visual preview on port 3000
      if (!isKovaSite) {
        setTimeout(() => {
          handleReloadPreview();
        }, 500);
      }

    } catch (err) {
      setMessages(prev => [
        ...prev, 
        { 
          role: 'assistant', 
          engine: activeLabel,
          text: `Engine Execution Error: ${err.message || err}`,
          thoughts: [],
          toolCalls: [],
          stats: null 
        }
      ]);
    } finally {
      setIsGenerating(false);
      setStatusNote('');
    }
  };

  // Header badge: 1 when the Kova engine is reachable
  const connectedCount = kovaReady ? 1 : 0;

  // Point the preview at the chosen project's own dev server (the main frontend keeps port 3000)
  const openProjectPreview = async (project) => {
    if (!project || !project.path) return;
    if (/[\\/]frontend$/i.test(project.path)) {
      setPreviewUrl(`${KOVA_SITE}/kova`);
      openPages();
      return;
    }
    if (activeTab === 'pages') setActiveTab('preview');
    setStatusNote(`Starting the ${project.name} preview… (the first start installs packages, which can take a minute)`);
    try {
      const url = await invoke('start_project_preview', { path: project.path });
      setPreviewUrl(url);
      setStatusNote('');
    } catch (err) {
      setStatusNote(`Preview could not start: ${err}`);
    }
  };

  // Create a project folder on disk, add it to the list, and open it
  const createAndOpenProject = async (name, template = 'obsidian-saas') => {
    const path = await invoke('create_project', { name });
    const record = buildProjectRecord(name, path, template);
    setProjects((prev) => [record, ...prev]);
    setWorkspacePath(record.path);
    setCurrentProjectName(record.name);
    setProjectChosen(true);
    openProjectPreview(record);
  };

  // First screen: choose a project before the workbench opens
  if (!projectChosen) {
    return (
      <StartScreen
        projects={projects}
        loading={!projectsReady}
        onCreateProject={createAndOpenProject}
        onOpenProject={(project) => {
          setWorkspacePath(project.path);
          setCurrentProjectName(project.name);
          setProjectChosen(true);
          openProjectPreview(project);
        }}
      />
    );
  }

  return (
    <div className="studio-container">
      {/* TOP HEADER */}
      <header className="studio-header">
        <div className="brand-section">
          <div className="brand-badge">
            <Sparkles size={15} />
            <span>KOVA</span>
          </div>

          {/* PROJECT SWITCHER */}
          <button 
            className="project-switch-pill"
            onClick={() => setShowProjectsModal(true)}
            title="Switch Workspace Project"
          >
            <Folder size={12} style={{ color: 'var(--accent-emerald)' }} />
            <span>{currentProjectName}</span>
            <ChevronDown size={11} style={{ opacity: 0.6 }} />
          </button>
        </div>

        {/* ENGINE PICKER IN HEADER CENTER */}
        <div className="engine-select-pill">
          <BrainCircuit size={13} style={{ color: 'var(--accent-emerald)' }} />
          <select 
            className="studio-select" 
            value={selectedEngine} 
            onChange={(e) => setSelectedEngine(e.target.value)}
          >
            <option value="kova:default">Kova Engine</option>
          </select>
        </div>

        {/* ACTION BUTTONS ON HEADER RIGHT */}
        <div className="system-pills">
          <button 
            className="export-zip-btn" 
            onClick={() => setShowFileJump(true)}
            title="Quick Open / Find File (Ctrl+P)"
          >
            <FileCode size={13} style={{ color: 'var(--accent-emerald)' }} />
            <span>Find (Ctrl+P)</span>
          </button>


          <button 
            className="export-zip-btn" 
            onClick={handleExportZip}
            title="Export full project as ZIP to Downloads"
          >
            <Download size={13} style={{ color: 'var(--accent-emerald)' }} />
            <span>Export</span>
          </button>

          <button 
            className="engines-modal-trigger"
            onClick={() => setShowEngineModal(true)}
            title="Manage Connected CLIs and Local Models"
          >
            <Zap size={13} style={{ color: 'var(--accent-emerald)' }} />
            <span>Engines ({connectedCount})</span>
          </button>
        </div>
      </header>


      {/* MAIN BODY: SIDEBAR + WORKBENCH */}
      <div className="app-body">
        <AppSidebar
          leftView={leftRailTab}
          rightView={activeTab}
          onOpenProjects={() => setShowProjectsModal(true)}
          onSelectLeft={setLeftRailTab}
          onSelectRight={setActiveTab}
          onOpenSettings={() => setShowSettingsModal(true)}
          onOpenModels={() => openPages(`${KOVA_SITE}/kova/models`)}
        />
      {/* MAIN SPLIT WORKBENCH */}
      <div className="workbench-split split">
        {/* LEFT: AUTONOMOUS AGENT CHAT OR FILES EXPLORER */}
        <section className="agent-pane" style={{ flex: `0 0 ${agentPaneWidth}px`, width: agentPaneWidth, minWidth: 0, maxWidth: 'none' }}>
          <div className="agent-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setLeftRailTab('chat')}
                className={`hub-tab-btn ${leftRailTab === 'chat' ? 'active html' : ''}`}
                style={{ padding: '4px 10px', fontSize: '11px', gap: '5px' }}
              >
                <Bot size={13} style={{ color: 'var(--accent-emerald)' }} />
                <span>Chat</span>
              </button>

              <button
                type="button"
                onClick={() => setLeftRailTab('files')}
                className={`hub-tab-btn ${leftRailTab === 'files' ? 'active html' : ''}`}
                style={{ padding: '4px 10px', fontSize: '11px', gap: '5px' }}
              >
                <Folder size={13} style={{ color: leftRailTab === 'files' ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
                <span>Files</span>
              </button>
            </div>

            <div className="agent-active-badge">
              <span className="pulsing-emerald-dot" />
              <span>{getEngineDisplayLabel(selectedEngine)}</span>
            </div>
          </div>

          {/* The chat stays mounted while Files is open, so a reply or build in progress keeps going. */}
          <div style={{ display: leftRailTab === 'files' ? 'none' : 'flex', flex: 1, minHeight: 0, flexDirection: 'column' }}>
            <KovaChat workspacePath={workspacePath} siteUrl={KOVA_SITE} onOpenPages={openPages} />
          </div>
          {leftRailTab === 'files' && (
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <FilesBrowser
                workspacePath={workspacePath}
                onSelectFile={(filePath) => {
                  setActiveTab('code');
                }}
                onNewFile={() => {
                  setActiveTab('code');
                }}
              />
            </div>
          )}
        </section>

        {/* DRAG HANDLE between chat and preview */}
        <div
          className="split-divider"
          onMouseDown={startSplitDrag}
          role="separator"
          aria-orientation="vertical"
          title="Drag to resize chat and preview"
        />

        {/* RIGHT: KRIKKIT MULTI-MODE WORKBENCH */}
        <section className="preview-pane">
          {/* WORKBENCH STAGE TABS TOOLBAR */}
          <div className="preview-toolbar">
            {activeTab === 'pages' && (
              <KovaPagesToolbar
                url={pagesUrl}
                onNavigate={openPages}
                onReload={() => setPagesFrameKey((k) => k + 1)}
              />
            )}

            {/* IF PREVIEW IS ACTIVE: VIEWPORT & URL BAR */}
            {activeTab === 'preview' && (
              <>
                <div className="viewport-switch">
                  <button 
                    className={`viewport-btn ${viewport === 'desktop' ? 'active' : ''}`}
                    onClick={() => setViewport('desktop')}
                    title="Desktop 100%"
                  >
                    <Monitor size={13} />
                  </button>
                  <button 
                    className={`viewport-btn ${viewport === 'tablet' ? 'active' : ''}`}
                    onClick={() => setViewport('tablet')}
                    title="Tablet 768px"
                  >
                    <Tablet size={13} />
                  </button>
                  <button 
                    className={`viewport-btn ${viewport === 'mobile' ? 'active' : ''}`}
                    onClick={() => setViewport('mobile')}
                    title="Mobile 390px"
                  >
                    <Smartphone size={13} />
                  </button>
                </div>

                <div className="preview-host-pill" title="Live preview target">
                  <span className="status-dot online" />
                  <span>{previewUrl.replace(/^https?:\/\//, '')}</span>
                </div>

                <div className="preview-actions">
                  <button 
                    className="tool-icon-btn" 
                    onClick={handleReloadPreview} 
                    title="Reload Preview"
                    style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <RefreshCw size={12} style={{ flexShrink: 0 }} />
                    <span style={{ whiteSpace: 'nowrap' }}>Reload</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* ACTIVE WORKBENCH STAGE CONTENT */}
          <div className="preview-viewport-container">
            {/* 0. KOVA PAGES: page list, describe-your-site, live pages and the visual editor */}
            {activeTab === 'pages' && (
              <iframe
                key={pagesFrameKey}
                src={pagesUrl}
                style={{ width: '100%', height: '100%', border: 'none', background: '#09090b' }}
                title="Kova pages"
              />
            )}

            {/* 0b. START A SITE: a project without a Kova site shows the templates instead of an empty preview */}
            {activeTab === 'preview' && !isKovaSite && (
              <TemplateGallery busyId={templateBusy} error={templateError} onUse={useTemplate} />
            )}

            {/* 1. LIVE PREVIEW */}
            {activeTab === 'preview' && isKovaSite && (
              <div 
                className={`preview-frame-wrapper ${viewport}`}
                style={{ 
                  position: 'relative', 
                  width: viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%', 
                  height: viewport === 'desktop' ? '100%' : '95%'
                }}
              >
                {/* 1. Iframe Surface */}
                <iframe 
                  ref={iframeRef}
                  src={previewUrl}
                  className={`preview-frame ${viewport}`}
                  style={{ width: '100%', height: '100%', border: 'none' }}
                  title="Live Preview"
                />
              </div>
            )}

            {/* 2. CODE CANVAS & FILE BROWSER */}
            {activeTab === 'code' && (
              <CodeCanvas
                workspacePath={workspacePath}
                onFileSaved={handleReloadPreview}
              />
            )}

            {/* 3. DIFF VIEWER */}
            {activeTab === 'diff' && (
              <DiffViewer
                workspacePath={workspacePath}
                recentFiles={recentFilesModified}
              />
            )}

            {/* 4. WORDPRESS BRIDGE */}
            {activeTab === 'wp' && (
              <WordPressBridge />
            )}

            {/* 5. TERMINAL DRAWER */}
            {activeTab === 'terminal' && (
              <TerminalDrawer
                workspacePath={workspacePath}
              />
            )}
          </div>
        </section>
      </div>
      </div>

      {/* KOVA ENGINE MODAL */}
      {showEngineModal && (
        <div className="modal-backdrop" onClick={() => setShowEngineModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="modal-icon-badge">
                  <Zap size={18} style={{ color: 'var(--accent-emerald)' }} />
                </div>
                <div>
                  <h3 className="modal-title">Kova Engine</h3>
                  <p className="modal-subtitle">Kova's own AI engine, served by the local Kova server on port 8001.</p>
                </div>
              </div>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '12px', color: kovaReady ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                {kovaReady ? 'Connected' : 'Not running. Start the app with launch-desktop.bat.'}
              </p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '12px 0 0' }}>
              <button className="btn-refresh-probing" onClick={checkEngine} disabled={isProbing}>
                <RefreshCw size={13} className={isProbing ? 'spinning' : ''} />
                <span>{isProbing ? 'Checking…' : 'Check again'}</span>
              </button>
              <button className="btn-close-secondary" onClick={() => setShowEngineModal(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

\1
      {/* PROJECTS MANAGER MODAL */}
      {showProjectsModal && (
        <ProjectsManagerModal
          currentPath={workspacePath}
          projects={projects}
          onProjectsChange={setProjects}
          onSelectProject={(newPath, name) => {
            setWorkspacePath(newPath);
            if (name) setCurrentProjectName(name);
            openProjectPreview({ path: newPath, name: name || newPath });
          }}
          onClose={() => setShowProjectsModal(false)}
        />
      )}

      {/* APP SETTINGS MODAL */}
      {showSettingsModal && (
        <AppSettingsModal
          open={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          onResizeWindow={applyWindowSize}
          onConfigureWordPress={() => setShowWordPressModal(true)}
          onOpenModels={() => { setShowSettingsModal(false); openPages(`${KOVA_SITE}/kova/models`); }}
        />
      )}

      {/* KRIKKIT IMPORT HUB MODAL */}
      <ImportHubModal
        open={showImportHubModal}
        initialTab={importHubInitialTab}
        onImportSuccess={() => {
          handleReloadPreview();
        }}
        onClose={() => setShowImportHubModal(false)}
      />

      {/* KRIKKIT WORDPRESS CONNECT MODAL */}
      <WordPressConnectModal
        open={showWordPressModal}
        onClose={() => setShowWordPressModal(false)}
      />

      {/* QUICK FILE JUMP / FIND FILE OVERLAY (CTRL+P) */}
      <FileJumpOverlay
        open={showFileJump}
        files={jumpFiles}
        onSelectFile={(f) => {
          setActiveTab('code');
        }}
        onClose={() => setShowFileJump(false)}
      />

      {/* DATASTORE & DATABASE MODAL */}
      <ConnectDatastoreModal
        open={showDatastoreModal}
        onClose={() => setShowDatastoreModal(false)}
        onConnected={(ds) => {
          handleSend(`Bind connected datastore (${ds.type}): ${ds.connString}`);
        }}
      />

      {/* FLOATING SAVE TRAY */}
      <SaveTray
        dirtyCount={dirtyFilesCount}
        autoSave={autoSaveEnabled}
        onSave={() => {
          setDirtyFilesCount(0);
        }}
        onToggleAutoSave={() => setAutoSaveEnabled(!autoSaveEnabled)}
        onDiscard={() => setDirtyFilesCount(0)}
      />
    </div>
  );
}

export default App;
