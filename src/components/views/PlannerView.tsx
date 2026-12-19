import React, { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { calculateDailyCapacity, calculateStreak, getLocalDateString } from '../../utils/career';

export function PlannerView() {
  const { state, logStudySession, toggleTaskComplete } = useApp();
  const todayIso = getLocalDateString();
  const dailyCapacity = calculateDailyCapacity(state);
  const streak = calculateStreak(state.studySessions, todayIso);

  const [timerMode, setTimerMode] = useState<'pomodoro' | 'custom' | 'stopwatch'>('pomodoro');
  const [plannedMinutes, setPlannedMinutes] = useState(25);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState('SQL');
  const [taskTitle, setTaskTitle] = useState('Focused Practice Session');
  const [sessionNotes, setSessionNotes] = useState('');

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const targetSeconds = plannedMinutes * 60;
  const displaySeconds =
    timerMode === 'stopwatch' ? elapsedSeconds : Math.max(0, targetSeconds - elapsedSeconds);
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');

  const todaySessions = state.studySessions.filter((s) => s.date === todayIso);
  const actualTodayMinutes = todaySessions.reduce((a, s) => a + s.actualMinutes, 0);
  const activeTasks = state.roadmapTasks.filter((t) => t.status !== 'completed').slice(0, 6);

  const handleSaveSession = () => {
    const minutesLogged = Math.max(1, Math.round(elapsedSeconds / 60) || plannedMinutes);
    logStudySession({
      subject,
      taskTitle: taskTitle.trim() || `${subject} Study Block`,
      mode: timerMode,
      plannedMinutes,
      actualMinutes: minutesLogged,
      notes: sessionNotes.trim(),
      date: todayIso,
      completedAt: new Date().toISOString(),
    });
    setRunning(false);
    setElapsedSeconds(0);
    setSessionNotes('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Daily Planner &amp; Focus Timer
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
          Today ({todayIso}) · Capacity: {dailyCapacity} hrs · Logged: {(actualTodayMinutes / 60).toFixed(1)} hrs · Streak: {streak} days
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Study Timer */}
        <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 gap-1">
              {(
                [
                  { id: 'pomodoro', label: 'Pomodoro (25m)' },
                  { id: 'custom', label: 'Custom Block' },
                  { id: 'stopwatch', label: 'Stopwatch' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setElapsedSeconds(0);
                    setTimerMode(m.id);
                    if (m.id === 'pomodoro') setPlannedMinutes(25);
                    if (m.id === 'custom') setPlannedMinutes(45);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    timerMode === m.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {timerMode !== 'stopwatch' && (
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <label htmlFor="planned-mins">Minutes:</label>
                <input
                  id="planned-mins"
                  type="number"
                  min={5}
                  max={180}
                  value={plannedMinutes}
                  onChange={(e) => setPlannedMinutes(Math.max(5, Number(e.target.value) || 25))}
                  className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            )}
          </div>

          <div className="py-6 text-center border-y border-slate-100 dark:border-slate-800">
            <div className="font-mono text-6xl sm:text-7xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {mins}:{secs}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Take a 5-minute stretch break after every 25–45 minutes of focused work.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? 'Pause' : 'Start Focus'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setElapsedSeconds(0);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleSaveSession}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-sm font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50"
              >
                <Save className="w-4 h-4" />
                Log Session
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {[
                  'SQL',
                  'Excel',
                  'Power BI',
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
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Focus Topic / Task
              </label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Session notes (what felt clear or difficult?)
              </label>
              <textarea
                rows={2}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="Write a brief takeaway before logging..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </section>

        {/* Suggested Queue */}
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any item to load it into the focus timer
            </p>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 overflow-y-auto">
            {activeTasks.map((t) => (
              <div key={t.id} className="px-5 py-3 flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubject(t.subject);
                    setTaskTitle(t.title);
                    setPlannedMinutes(Math.min(120, t.durationMinutes));
                  }}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate hover:text-blue-600 dark:hover:text-blue-400">
                    {t.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {t.subject} · {t.durationMinutes} min
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => toggleTaskComplete(t.id)}
                  aria-label={`Complete ${t.title}`}
                  className="text-slate-400 hover:text-emerald-600 p-1 shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Session History */}
      <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Logged Study Sessions
          </h2>
        </div>
        {state.studySessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No sessions logged yet. Start the timer above and click &ldquo;Log Session&rdquo; to record genuine progress.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left px-5 py-2.5 font-medium">Date</th>
                  <th className="text-left px-5 py-2.5 font-medium">Subject</th>
                  <th className="text-left px-5 py-2.5 font-medium">Topic</th>
                  <th className="text-right px-5 py-2.5 font-medium">Planned</th>
                  <th className="text-right px-5 py-2.5 font-medium">Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.studySessions.slice(0, 15).map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {s.date}
                    </td>
                    <td className="px-5 py-3 text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap">
                      {s.subject}
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {s.taskTitle}
                      {s.notes && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {s.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-500 tabular-nums whitespace-nowrap">
                      {s.plannedMinutes} min
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap">
                      {s.actualMinutes} min
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
