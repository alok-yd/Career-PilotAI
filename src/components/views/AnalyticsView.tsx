import React, { useState } from 'react';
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
  computeRoleReadiness,
  computeSkillProficiency,
  getLocalDateString,
  getWeeklyHoursData,
} from '../../utils/career';

export function AnalyticsView() {
  const { state, notify } = useApp();
  const readiness = computeRoleReadiness(state);
  const skills = computeSkillProficiency(state);
  const todayIso = getLocalDateString();
  const dailyCapacity = calculateDailyCapacity(state);
  const weeklyData = getWeeklyHoursData(state.studySessions, dailyCapacity, todayIso);
  const hoursThisWeek = weeklyData.reduce((a, b) => a + b.actual, 0);

  const [jdText, setJdText] = useState('');
  const [gapResult, setGapResult] = useState<{
    strongSkills: string[];
    missingOrWeakSkills: string[];
    recommendedNextActions: string[];
    mockInterviewFocus: string[];
  } | null>(null);
  const [weeklyReport, setWeeklyReport] = useState('');
  const [loadingGap, setLoadingGap] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState('');

  const roleCards = [
    { label: 'Data Analyst', value: readiness.dataAnalyst },
    { label: 'BI Analyst', value: readiness.biAnalyst },
    { label: 'Data Scientist', value: readiness.dataScientist },
    { label: 'ML Engineer', value: readiness.mlEngineer },
    { label: 'Applied AI Engineer', value: readiness.appliedAiEngineer },
  ];

  const handleSkillGap = async () => {
    if (jdText.trim().length < 20) {
      setError('Paste a job description (at least 20 characters).');
      return;
    }
    setLoadingGap(true);
    setError('');
    try {
      const resp = await fetch('/api/ai/skill-gap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobDescription: jdText,
          demonstratedSkills: skills.map((s) => ({
            skill: s.skill,
            score: s.score,
            evidenceCount: s.evidenceCount,
          })),
          targetRole: state.profile.targetRole,
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Skill gap check failed.');
      setGapResult(data.report);
      notify('Skill gap report generated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze job description.');
    } finally {
      setLoadingGap(false);
    }
  };

  const handleWeeklyReport = async () => {
    setLoadingReport(true);
    setError('');
    try {
      const s1 = calculateRoadmapProgress(state.roadmapTasks, 1);
      const s2 = calculateRoadmapProgress(state.roadmapTasks, 2);
      const resp = await fetch('/api/ai/weekly-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summaryData: {
            name: state.profile.name,
            stage1Percent: s1.percent,
            stage2Percent: s2.percent,
            hoursThisWeek: Number(hoursThisWeek.toFixed(1)),
            plannedHoursThisWeek: Number((dailyCapacity * 7).toFixed(1)),
            completedTasks: state.roadmapTasks
              .filter((t) => t.status === 'completed')
              .slice(0, 10)
              .map((t) => t.title),
            pendingTasks: state.roadmapTasks
              .filter((t) => t.status !== 'completed')
              .slice(0, 8)
              .map((t) => t.title),
            applicationsCount: state.jobApplications.length,
            recentInterviews: state.interviewSessions
              .slice(0, 5)
              .map((i) => `${i.targetRole}: ${i.overallScore}/100`),
            weakSkills: skills
              .filter((s) => s.score === null || s.score < 60)
              .map((s) => `${s.skill} (${s.score === null ? 'Not assessed' : `${s.score}/100`})`),
          },
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Weekly report generation failed.');
      setWeeklyReport(data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate weekly report.');
    } finally {
      setLoadingReport(false);
    }
  };

  const chartSkills = skills.map((s) => ({
    skill: s.skill.length > 10 ? s.skill.slice(0, 9) + '…' : s.skill,
    score: s.score ?? 0,
  }));

  const salaryProgressPct =
    state.profile.salaryTargetLpa > 0
      ? Math.min(
          100,
          Math.round((state.profile.currentCtcLpa / state.profile.salaryTargetLpa) * 100)
        )
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Analytics &amp; Career Reports
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Transparent readiness metrics calculated strictly from completed tasks, quizzes, projects, and mock interviews
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Role Readiness Meters */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {roleCards.map((r) => (
          <div
            key={r.label}
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{r.label}</div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {r.value}%
            </div>
            <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all"
                style={{ width: `${r.value}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Skill Proficiency Chart */}
        <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Skill Proficiency (Evidence-Backed)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Skills remain unassessed until you complete related tasks, quizzes, coding reviews, or study sessions.
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSkills}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="skill" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="score" name="Proficiency" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Salary Trajectory Tracker */}
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Career Compensation Target
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ambitious target estimate (~24 months post-joining) — not a guaranteed outcome.
            </p>
          </div>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Current CTC</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                ₹{state.profile.currentCtcLpa} LPA
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Long-term Target</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                ₹{state.profile.salaryTargetLpa} LPA
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Applications Sent</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {state.jobApplications.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Mock Interviews</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {state.interviewSessions.length}
              </span>
            </div>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-sky-500 rounded-full" style={{ width: `${salaryProgressPct}%` }} />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Update current CTC and targets anytime in Profile &amp; Settings.
          </p>
        </section>
      </div>

      {/* AI Skill Gap Detector & Weekly Report */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            AI Skill Gap Detector
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Paste a target job description to compare its requirements against your demonstrated skill evidence.
          </p>
          <textarea
            rows={4}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste a Data Analyst or ML Engineer job description here..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <button
            type="button"
            disabled={loadingGap}
            onClick={handleSkillGap}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loadingGap ? 'Analyzing...' : 'Analyze Skill Gaps'}
          </button>

          {gapResult && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs">
              <div>
                <strong className="text-emerald-700 dark:text-emerald-400">Demonstrated Strengths:</strong>{' '}
                {gapResult.strongSkills.join(', ') || 'None verified yet'}
              </div>
              <div>
                <strong className="text-amber-700 dark:text-amber-400">Needs Focus / Missing:</strong>{' '}
                {gapResult.missingOrWeakSkills.join(', ') || 'None flagged'}
              </div>
              <div>
                <strong className="text-slate-900 dark:text-slate-100">Recommended Next Actions:</strong>
                <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-600 dark:text-slate-300">
                  {gapResult.recommendedNextActions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                AI Weekly Career Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded solely in your recorded hours, tasks, and assessments.
              </p>
            </div>
            <button
              type="button"
              disabled={loadingReport}
              onClick={handleWeeklyReport}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              {loadingReport ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
          {weeklyReport ? (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[280px] overflow-y-auto">
              {weeklyReport}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2">
              Click Generate Report to receive an honest summary of this week&apos;s progress, weak areas, and adjustments for next week.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
