import { useState } from 'react';
import { Menu, MessageSquare, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { CopilotDrawer } from './components/CopilotDrawer';
import { DashboardView } from './components/views/DashboardView';
import { RoadmapView } from './components/views/RoadmapView';
import { PlannerView } from './components/views/PlannerView';
import { MentorView } from './components/views/MentorView';
import { LearningHubView } from './components/views/LearningHubView';
import { InterviewArenaView } from './components/views/InterviewArenaView';
import { CodingView } from './components/views/CodingView';
import { ProjectsView } from './components/views/ProjectsView';
import { JobsView } from './components/views/JobsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { NotesView } from './components/views/NotesView';
import { SettingsView } from './components/views/SettingsView';

function WorkspaceShell() {
  const { activeNav, setCopilotOpen, toasts, dismissToast } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentLabel = NAV_ITEMS.find((i) => i.id === activeNav)?.label || 'Overview';

  const renderView = () => {
    switch (activeNav) {
      case 'dashboard':
        return <DashboardView />;
      case 'roadmap':
        return <RoadmapView />;
      case 'planner':
        return <PlannerView />;
      case 'mentor':
        return <MentorView />;
      case 'learning':
        return <LearningHubView />;
      case 'interviews':
        return <InterviewArenaView />;
      case 'coding':
        return <CodingView />;
      case 'projects':
        return <ProjectsView />;
      case 'jobs':
        return <JobsView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'notes':
        return <NotesView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Workspace Top Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-white/95 dark:bg-[#141E30]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate whitespace-nowrap">
              CareerPilot AI <span className="mx-1.5 text-slate-300 dark:text-slate-600">/</span>
              <span className="text-slate-900 dark:text-slate-100 font-semibold">{currentLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCopilotOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-800 dark:text-slate-100 hover:border-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Ask Copilot
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
          {renderView()}
        </main>
      </div>

      <CopilotDrawer />

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-2.5 rounded-lg border shadow-md text-xs font-medium flex items-center justify-between gap-3 ${
              t.tone === 'error'
                ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200'
                : t.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-white border-slate-200 text-slate-800 dark:bg-[#1E293B] dark:border-slate-700 dark:text-slate-100'
            }`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(t.id)}
              className="opacity-60 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
