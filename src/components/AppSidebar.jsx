import React from 'react';
import { Folder, FolderOpen, Bot, LayoutTemplate, Globe, Code2, GitCompare, Database, Terminal, Settings, KeyRound } from 'lucide-react';

function SidebarItem({ icon: Icon, label, active = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-pressed={active}
      className={`sidebar-item ${active ? 'active' : ''}`}
    >
      <Icon size={16} />
      <span>{label}</span>
    </button>
  );
}

/**
 * Left-most navigation rail.
 * Left column (chat/files) and right column (pages/preview/code/diff/wp/terminal) are
 * independent, so each group has its own selection.
 */
export function AppSidebar({
  leftView,
  rightView,
  onOpenProjects,
  onSelectLeft,
  onSelectRight,
  onOpenSettings,
  onOpenModels,
}) {
  return (
    <nav className="app-sidebar" aria-label="Main navigation">
      <SidebarItem icon={Folder} label="Projects" onClick={onOpenProjects} />

      <div className="sidebar-divider" />

      <SidebarItem icon={Bot} label="Chat" active={leftView === 'chat'} onClick={() => onSelectLeft('chat')} />
      <SidebarItem icon={FolderOpen} label="Files" active={leftView === 'files'} onClick={() => onSelectLeft('files')} />

      <div className="sidebar-divider" />

      <SidebarItem icon={LayoutTemplate} label="Pages" active={rightView === 'pages'} onClick={() => onSelectRight('pages')} />
      <SidebarItem icon={Globe} label="Preview" active={rightView === 'preview'} onClick={() => onSelectRight('preview')} />
      <SidebarItem icon={Code2} label="Code" active={rightView === 'code'} onClick={() => onSelectRight('code')} />
      <SidebarItem icon={GitCompare} label="Diff" active={rightView === 'diff'} onClick={() => onSelectRight('diff')} />
      <SidebarItem icon={Database} label="WordPress" active={rightView === 'wp'} onClick={() => onSelectRight('wp')} />
      <SidebarItem icon={Terminal} label="Terminal" active={rightView === 'terminal'} onClick={() => onSelectRight('terminal')} />

      <div className="sidebar-spacer" />

      <SidebarItem icon={KeyRound} label="Models" onClick={onOpenModels} />
      <SidebarItem icon={Settings} label="Settings" onClick={onOpenSettings} />
    </nav>
  );
}

export default AppSidebar;
