import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, Calendar } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Difficulty, Priority, RoadmapTask } from '../../types';
import {
  addMonthsIso,
  calculateRoadmapProgress,
  computePhaseDateWindow,
  getLocalDateString,
} from '../../utils/career';

export function RoadmapView() {
  const { state, addTask, updateTask, deleteTask, toggleTaskComplete, notify } = useApp();
  const [stageTab, setStageTab] = useState<1 | 2>(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('SQL');
  const [newDuration, setNewDuration] = useState(90);
  const [newPriority, setNewPriority] = useState<Priority>('medium');
  const [newDifficulty, setNewDifficulty] = useState<Difficulty>('intermediate');
  const [newDueDate, setNewDueDate] = useState(
    stageTab === 1 ? state.profile.prepStartDate : state.profile.joiningDate
  );

  const [editingProofId, setEditingProofId] = useState<string | null>(null);
  const [proofNoteDraft, setProofNoteDraft] = useState('');

  const todayIso = getLocalDateString();
  const stage1Progress = calculateRoadmapProgress(state.roadmapTasks, 1);
  const stage2Progress = calculateRoadmapProgress(state.roadmapTasks, 2);

  const groupedPhases = useMemo(() => {
    const filtered = state.roadmapTasks.filter((t) => {
      if (t.stage !== stageTab) return false;
      if (statusFilter === 'pending' && t.status === 'completed') return false;
      if (statusFilter === 'completed' && t.status !== 'completed') return false;
      return true;
    });

    const map = new Map<
      string,
      {
        phaseId: string;
        phaseTitle: string;
        monthOffsetStart: number;
        monthOffsetEnd: number;
        tasks: RoadmapTask[];
      }
    >();

    for (const t of filtered) {
      const existing = map.get(t.phaseId);
      if (existing) {
        existing.tasks.push(t);
      } else {
        map.set(t.phaseId, {
          phaseId: t.phaseId,
          phaseTitle: t.phaseTitle,
          monthOffsetStart: t.monthOffsetStart,
          monthOffsetEnd: t.monthOffsetEnd,
          tasks: [t],
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.monthOffsetStart - b.monthOffsetStart);
  }, [state.roadmapTasks, stageTab, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addTask({
      stage: stageTab,
      phaseId: stageTab === 1 ? 's1-custom' : 's2-custom',
      phaseTitle: stageTab === 1 ? 'Custom Stage 1 Tasks' : 'Custom Stage 2 AI/ML Tasks',
      monthOffsetStart: 0,
      monthOffsetEnd: 0,
      title: newTitle.trim(),
      subject: newSubject,
      description: 'Custom task added to your career roadmap.',
      durationMinutes: Number(newDuration) || 60,
      priority: newPriority,
      difficulty: newDifficulty,
      status: 'pending',
      dueDate: newDueDate || todayIso,
    });
    setNewTitle('');
    setShowAddForm(false);
  };

  const moveNextDay = (task: RoadmapTask) => {
    const dt = new Date(`${task.dueDate || todayIso}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + 1);
    updateTask(task.id, { dueDate: dt.toISOString().slice(0, 10) });
    notify('Moved task deadline to next day.', 'info');
  };

  const stage2AnchorLabel = state.profile.joiningDate;
  const target24mLabel = addMonthsIso(state.profile.joiningDate, 24);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            My Career Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Data Analyst → ML-focused Analyst → Applied AI / ML Engineer · Ambitious target: ₹{state.profile.salaryTargetLpa} LPA (~24 months post-joining)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      </div>

      {/* Stage Switcher Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setStageTab(1)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              stageTab === 1
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Stage 1: Data Analyst ({stage1Progress.percent}%)
          </button>
          <button
            type="button"
            onClick={() => setStageTab(2)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              stageTab === 2
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Stage 2: AI/ML Transition ({stage2Progress.percent}%)
          </button>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
          {(['all', 'pending', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Anchor Notice */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          {stageTab === 1 ? (
            <span>
              Placement prep starts <strong>{state.profile.prepStartDate}</strong> · 5-month sprint ({state.profile.preEmploymentHours} hrs/day) · Target 250–350 NCR applications
            </span>
          ) : (
            <span>
              Anchored to actual joining date <strong>{stage2AnchorLabel}</strong> · 24-month track ending <strong>{target24mLabel}</strong> ({state.profile.postEmploymentHours} hrs/day post-joining)
            </span>
          )}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Change dates in Profile &amp; Settings
        </span>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3"
        >
          <input
            type="text"
            required
            placeholder="Task title (e.g., Practice SQL RANK queries)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <select
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {[
              'Excel',
              'Power BI',
              'SQL',
              'Python',
              'Statistics',
              'Business Analytics',
              'Machine Learning',
              'Deep Learning',
              'Generative AI',
              'MLOps',
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={15}
            max={600}
            value={newDuration}
            onChange={(e) => setNewDuration(Number(e.target.value))}
            aria-label="Duration in minutes"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
          />
          <input
            type="date"
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            aria-label="Due date"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <div className="flex gap-2">
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as Priority)}
              aria-label="Priority"
              className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={newDifficulty}
              onChange={(e) => setNewDifficulty(e.target.value as Difficulty)}
              aria-label="Difficulty"
              className="flex-1 px-2 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="md:col-span-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              Save Task
            </button>
          </div>
        </form>
      )}

      {/* Phase Accordions / Sections */}
      <div className="space-y-5">
        {groupedPhases.map((phase) => {
          const anchor = stageTab === 1 ? state.profile.prepStartDate : state.profile.joiningDate;
          const dateWindow = computePhaseDateWindow(
            anchor,
            phase.monthOffsetStart,
            phase.monthOffsetEnd
          );
          const doneCount = phase.tasks.filter((t) => t.status === 'completed').length;

          return (
            <section
              key={phase.phaseId}
              className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {phase.phaseTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {dateWindow.label} · {doneCount}/{phase.tasks.length} completed
                  </p>
                </div>
                {phase.tasks[0]?.milestoneName && (
                  <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                    Milestone: {phase.tasks[0].milestoneName}
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {phase.tasks.map((task) => {
                  const done = task.status === 'completed';
                  const overdue = !done && task.dueDate < todayIso;
                  return (
                    <div key={task.id} className="px-5 py-4 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleTaskComplete(task.id)}
                            aria-label={done ? `Undo ${task.title}` : `Complete ${task.title}`}
                            className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                          >
                            {done ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-500" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <div
                              className={`text-sm font-medium ${
                                done
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {task.title}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                              {task.description}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              <span>{task.subject}</span>
                              <span aria-hidden="true">·</span>
                              <span>{task.durationMinutes} min</span>
                              <span aria-hidden="true">·</span>
                              <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                                Due {task.dueDate}{overdue ? ' (Overdue)' : ''}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{task.difficulty}</span>
                            </div>
                            {task.proofNote && (
                              <div className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                                Proof / note: {task.proofNote}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                          {!done && (
                            <button
                              type="button"
                              onClick={() => moveNextDay(task)}
                              className="text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                            >
                              +1 day
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProofId(editingProofId === task.id ? null : task.id);
                              setProofNoteDraft(task.proofNote || '');
                            }}
                            className="text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                          >
                            Note
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {editingProofId === task.id && (
                        <div className="pl-8 flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={proofNoteDraft}
                            onChange={(e) => setProofNoteDraft(e.target.value)}
                            placeholder="Add completion proof URL or reflection note..."
                            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              updateTask(task.id, { proofNote: proofNoteDraft });
                              setEditingProofId(null);
                              notify('Saved task note.', 'success');
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                          >
                            Save Note
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {groupedPhases.length === 0 && (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No roadmap tasks match the selected filter.
          </div>
        )}
      </div>
    </div>
  );
}
