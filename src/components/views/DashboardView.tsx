import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Code2,
  FolderKanban,
  MessageSquare,
  Video,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  calculateDailyCapacity,
  calculateRoadmapProgress,
  calculateStreak,
  computeRoleReadiness,
  generateDynamicRecommendation,
  getLocalDateString,
  getWeeklyHoursData,
} from '../../utils/career';

function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date())
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView() {
  const { state, setActiveNav, toggleTaskComplete } = useApp();
  const todayIso = getLocalDateString();
  const dailyCapacity = calculateDailyCapacity(state);
  const readiness = computeRoleReadiness(state);
  const overallRoadmap = calculateRoadmapProgress(state.roadmapTasks);
  const stage1 = calculateRoadmapProgress(state.roadmapTasks, 1);
  const streak = calculateStreak(state.studySessions, todayIso);
  const weeklyData = getWeeklyHoursData(state.studySessions, dailyCapacity, todayIso);
  const weeklyHours = weeklyData.reduce((acc, d) => acc + d.actual, 0);
  const outstandingCount = state.roadmapTasks.filter((t) => t.status !== 'completed').length;
  const todaysTasks = state.roadmapTasks
    .filter((t) => t.stage === 1 && t.status !== 'completed')
    .slice(0, 4);
  const completedToday = state.roadmapTasks
    .filter((t) => t.completedAt?.slice(0, 10) === todayIso)
    .slice(0, 2);
  const visiblePlan = [...todaysTasks, ...completedToday].slice(0, 5);
  const nextMilestoneTask = state.roadmapTasks.find(
    (t) => t.stage === 1 && t.status !== 'completed' && t.milestoneName
  );
  const recommendation = generateDynamicRecommendation(state);
  const firstName = state.profile.name.split(' ')[0] || 'Alok';

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {getGreeting()}, {firstName}.
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            <span>{state.profile.targetRole} track</span>
            <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
            <span>Stage 1 target: {state.profile.targetFirstJobWindow}</span>
            <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
            <span>{dailyCapacity} hrs/day capacity</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveNav('planner')}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Start Study Session
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('mentor')}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Ask AI Mentor
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Data Analyst readiness
            </div>
            <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {readiness.dataAnalyst}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                evidence-based
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all"
                style={{ width: `${readiness.dataAnalyst}%` }}
              />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Target: 75%+ before interviews
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              AI / ML readiness
            </div>
            <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {readiness.mlEngineer}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Stage 2
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all"
                style={{ width: `${readiness.mlEngineer}%` }}
              />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Dynamic 24-month track
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Roadmap completion
            </div>
            <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {overallRoadmap.percent}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {overallRoadmap.completed}/{overallRoadmap.total} tasks
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all"
                style={{ width: `${overallRoadmap.percent}%` }}
              />
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Stage 1: {stage1.completed}/{stage1.total} · Stage 2: {overallRoadmap.completed - stage1.completed}/{overallRoadmap.total - stage1.total}
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Weekly study hours
            </div>
            <div className="mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
              <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {weeklyHours.toFixed(1)}h
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {streak} day streak
              </span>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {outstandingCount} outstanding {outstandingCount === 1 ? 'task' : 'tasks'} · {state.jobApplications.length}{' '}
            {state.jobApplications.length === 1 ? 'application' : 'applications'}
          </p>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Today's Learning Plan */}
        <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Today&apos;s Learning Plan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Prioritized from your active Stage 1 roadmap ({stage1.completed}/{stage1.total} done)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('roadmap')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View full roadmap
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visiblePlan.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  All Stage 1 roadmap tasks are complete.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveNav('roadmap')}
                  className="mt-3 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  Open Stage 2 AI/ML Plan
                </button>
              </div>
            ) : (
              visiblePlan.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div
                    key={task.id}
                    className="px-5 py-3.5 flex items-start sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task.id)}
                        aria-label={done ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                        className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 shrink-0"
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
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap gap-x-2 tabular-nums">
                          <span>{task.subject}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.durationMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.priority} priority</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{task.difficulty}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav('planner')}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors"
                    >
                      Start
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: AI Mentor Recommendation & Next Milestone */}
        <div className="space-y-6">
          <section className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 rounded-xl p-5">
            <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
              AI Mentor recommendation
            </div>
            <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
              {recommendation.headline}
            </h3>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {recommendation.body}
            </p>
            <button
              type="button"
              onClick={() => setActiveNav(recommendation.targetSection)}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline"
            >
              {recommendation.ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Next milestone
            </div>
            <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
              {nextMilestoneTask?.milestoneName || 'All milestones achieved'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {nextMilestoneTask
                ? `${nextMilestoneTask.phaseTitle} · Due ${nextMilestoneTask.dueDate}`
                : 'Continue refining interviews and Stage 2 projects.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveNav('projects')}
              className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Open Project Lab
            </button>
          </section>
        </div>
      </div>

      {/* Weekly Progress Chart & Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Planned vs. Actual Study Hours (Last 7 Days)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Updates live as you log real study sessions in Daily Planner
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span>Planned ({dailyCapacity}h/day)</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">Actual</span>
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid rgba(148,163,184,0.3)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="planned" name="Planned (h)" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Actual (h)" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Study timer', icon: CalendarClock, nav: 'planner' as const },
              { label: 'AI Mentor', icon: MessageSquare, nav: 'mentor' as const },
              { label: 'Mock interview', icon: Video, nav: 'interviews' as const },
              { label: 'Practise SQL', icon: Code2, nav: 'coding' as const },
              { label: 'Project Lab', icon: FolderKanban, nav: 'projects' as const },
              { label: 'Flashcards', icon: BookOpen, nav: 'learning' as const },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setActiveNav(item.nav)}
                  className="flex flex-col items-start gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors text-left"
                >
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
