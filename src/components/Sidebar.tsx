import React from 'react';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  Video,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';
import { useApp } from '../context/AppContext';

export const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ElementType }> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'roadmap', label: 'My Roadmap', icon: Compass },
  { id: 'planner', label: 'Daily Planner', icon: CalendarClock },
  { id: 'mentor', label: 'AI Mentor', icon: MessageSquare },
  { id: 'learning', label: 'Learning Hub', icon: BookOpen },
  { id: 'interviews', label: 'Interview Arena', icon: Video },
  { id: 'coding', label: 'Coding Practice', icon: Code2 },
  { id: 'projects', label: 'Project Lab', icon: FolderKanban },
  { id: 'jobs', label: 'Job Tracker', icon: Briefcase },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'notes', label: 'Notes & Resources', icon: FileText },
  { id: 'settings', label: 'Profile & Settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { activeNav, setActiveNav, state, user, toggleTheme, handleSignIn, handleSignOut } =
    useApp();

  const handleSelect = (id: NavSection) => {
    setActiveNav(id);
    onCloseMobile();
  };

  const navContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#141E30] border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800">
        {!collapsed || isMobile ? (
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-display font-bold text-sm shrink-0">
              CP
            </div>
            <span className="font-display font-bold text-[15px] tracking-tight text-slate-900 dark:text-slate-100">
              CareerPilot AI
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            aria-label="CareerPilot AI home"
            className="w-8 h-8 mx-auto rounded-lg bg-blue-600 flex items-center justify-center text-white font-display font-bold text-sm"
          >
            CP
          </button>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed && !isMobile ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`} />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={state.profile.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
        >
          {state.profile.theme === 'light' ? (
            <Moon className="w-4 h-4 shrink-0" />
          ) : (
            <Sun className="w-4 h-4 shrink-0" />
          )}
          {(!collapsed || isMobile) && (
            <span>{state.profile.theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          )}
        </button>

        {(!collapsed || isMobile) && (
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <img
              src="/src/assets/images/avatar_alok_1797702051775.jpg"
              alt={state.profile.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {state.profile.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user ? user.email || 'Cloud synced' : 'Local workspace'}
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={user ? handleSignOut : handleSignIn}
          className={`w-full flex items-center gap-2 justify-center px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            user
              ? 'text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {user ? <LogOut className="w-3.5 h-3.5 shrink-0" /> : <LogIn className="w-3.5 h-3.5 shrink-0" />}
          {(!collapsed || isMobile) && (
            <span>{user ? 'Sign out' : 'Sign in with Google'}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close overlay"
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <div className="relative w-[264px] max-w-[82vw] h-full shadow-xl z-10">
            {navContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
