import React, { useState } from 'react';
import { CheckCircle2, Circle, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ProjectItem } from '../../types';

export function ProjectsView() {
  const { state, updateProject, notify } = useApp();
  const [catFilter, setCatFilter] = useState<'all' | ProjectItem['category']>('all');
  const [selectedId, setSelectedId] = useState<string>(state.projects[0]?.id || '');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [aiFeedback, setAiFeedback] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const visible = state.projects.filter((p) => catFilter === 'all' || p.category === catFilter);
  const active = state.projects.find((p) => p.id === selectedId) || visible[0];

  const toggleMilestone = (proj: ProjectItem, milestoneId: string) => {
    const milestones = proj.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    const done = milestones.filter((m) => m.completed).length;
    const status: ProjectItem['status'] =
      done === 0 ? 'not_started' : done === milestones.length ? 'completed' : 'in_progress';
    updateProject(proj.id, { milestones, status });
  };

  const handleReviewCode = async () => {
    if (!active || !codeSnippet.trim()) return;
    setReviewing(true);
    setAiFeedback('');
    try {
      const resp = await fetch('/api/ai/code/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: active.title,
          problemDescription: active.problemStatement,
          language: 'python',
          code: codeSnippet,
          mode: 'project_review',
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Project review failed.');
      setAiFeedback(
        `${data.review.feedback}\n\nImprovements:\n- ${(data.review.improvements || []).join('\n- ')}`
      );
      notify('Static project code review complete.', 'success');
    } catch (err) {
      setAiFeedback(err instanceof Error ? err.message : 'Unable to review code.');
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Project Lab
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            9 structured portfolio builds across Data Analytics, Machine Learning, and Generative AI
          </p>
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1 flex-wrap">
          {(
            [
              { id: 'all', label: 'All (9)' },
              { id: 'data_analyst', label: 'Data Analyst' },
              { id: 'machine_learning', label: 'ML' },
              { id: 'generative_ai', label: 'GenAI' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCatFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                catFilter === f.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Project List */}
        <div className="xl:col-span-4 space-y-2.5">
          {visible.map((p) => {
            const done = p.milestones.filter((m) => m.completed).length;
            const isSelected = active?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setAiFeedback('');
                }}
                className={`w-full text-left p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] hover:border-blue-300'
                }`}
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                  {p.category.replace('_', ' ')} · {p.difficulty} · {p.status.replace('_', ' ')}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {p.title}
                </div>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {done}/{p.milestones.length} milestones completed
                </div>
              </button>
            );
          })}
        </div>

        {/* Project Detail */}
        {active && (
          <section className="xl:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs text-blue-600 dark:text-blue-400 font-medium capitalize">
                  {active.category.replace('_', ' ')} · {active.difficulty}
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {active.title}
                </h2>
              </div>
              <select
                value={active.status}
                onChange={(e) =>
                  updateProject(active.id, { status: e.target.value as ProjectItem['status'] })
                }
                aria-label="Project status"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="not_started">Not started</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Problem Statement
                </h3>
                <p className="text-slate-700 dark:text-slate-300">{active.problemStatement}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Business Objective
                </h3>
                <p className="text-slate-700 dark:text-slate-300">{active.businessObjective}</p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400">
              <strong>Tech stack:</strong> {active.techStack.join(' · ')}
              <span className="mx-2">|</span>
              <strong>Dataset:</strong> {active.datasetNote}
            </div>

            {/* Milestones */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Implementation Milestones
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-lg">
                {active.milestones.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMilestone(active, m.id)}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    {m.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span
                      className={`text-sm ${
                        m.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {m.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Repository Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  GitHub Repository URL
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={active.githubUrl}
                    onChange={(e) => updateProject(active.id, { githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  {active.githubUrl.startsWith('https://') && (
                    <a
                      href={active.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open GitHub repository"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Live Demo / Dashboard URL
                </label>
                <input
                  type="url"
                  value={active.demoUrl}
                  onChange={(e) => updateProject(active.id, { demoUrl: e.target.value })}
                  placeholder="https://app.powerbi.com/..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Documentation Checklist */}
            <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
              {(
                [
                  { key: 'readme', label: 'README complete' },
                  { key: 'architecture', label: 'Architecture noted' },
                  { key: 'screenshots', label: 'Screenshots attached' },
                  { key: 'insights', label: 'Business insights written' },
                ] as const
              ).map((doc) => (
                <label key={doc.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active.documentationChecks[doc.key]}
                    onChange={(e) =>
                      updateProject(active.id, {
                        documentationChecks: {
                          ...active.documentationChecks,
                          [doc.key]: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-slate-300 text-blue-600"
                  />
                  {doc.label}
                </label>
              ))}
            </div>

            {/* AI Static Code Reviewer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AI Project Code Reviewer (Static Analysis Only)
              </h3>
              <textarea
                rows={4}
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                placeholder="Paste a notebook snippet, DAX formula, or module to review readability, edge cases, and structure..."
                className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <button
                type="button"
                disabled={reviewing || !codeSnippet.trim()}
                onClick={handleReviewCode}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {reviewing ? 'Reviewing...' : 'Review Snippet'}
              </button>
              {aiFeedback && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {aiFeedback}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
