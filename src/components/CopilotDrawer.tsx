import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateDailyCapacity,
  calculateRoadmapProgress,
  computeSkillProficiency,
} from '../utils/career';

export function CopilotDrawer() {
  const { copilotOpen, setCopilotOpen, activeNav, state, aiConfigured } = useApp();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [error, setError] = useState('');

  if (!copilotOpen) return null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt || loading) return;
    setInput('');
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setLoading(true);

    try {
      const s1 = calculateRoadmapProgress(state.roadmapTasks, 1);
      const s2 = calculateRoadmapProgress(state.roadmapTasks, 2);
      const skills = computeSkillProficiency(state);
      const weakSkills = skills
        .filter((s) => s.score !== null && s.score < 60)
        .map((s) => `${s.skill} (${s.score}/100)`);

      const resp = await fetch('/api/ai/mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: activeNav === 'interviews' ? 'interview_coach' : 'doubt_solver',
          message: prompt,
          model: state.profile.preferredModel,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.text })),
          context: {
            name: state.profile.name,
            currentStatus: state.profile.currentStatus,
            targetRole: state.profile.targetRole,
            longTermRole: state.profile.longTermRole,
            joiningDate: state.profile.joiningDate,
            dailyHours: calculateDailyCapacity(state),
            stage1Percent: s1.percent,
            stage2Percent: s2.percent,
            pendingTasks: state.roadmapTasks
              .filter((t) => t.status !== 'completed')
              .slice(0, 5)
              .map((t) => t.title),
            weakSkills,
            memoryNotes: state.mentorMemory.slice(0, 6).map((m) => m.content),
            activePage: activeNav,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not reach AI Copilot.');
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close Career Copilot"
        className="fixed inset-0 bg-slate-900/30"
        onClick={() => setCopilotOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#1E293B] border-l border-slate-200 dark:border-slate-700 h-full flex flex-col shadow-xl">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Career Copilot
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Context: {activeNav}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setCopilotOpen(false)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!aiConfigured && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              AI responses require a Gemini API key configured in Settings &gt; Secrets.
            </div>
          )}

          {messages.length === 0 && (
            <div className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Ask a quick question about what you are working on in <strong className="text-slate-700 dark:text-slate-200">{activeNav}</strong>. For example: &ldquo;Explain DAX context transition briefly&rdquo; or &ldquo;How should I prioritize today&rsquo;s 8 hours?&rdquo;
            </div>
          )}

          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === 'user'
                  ? 'bg-blue-600 text-white ml-8'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 mr-4'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500 dark:text-slate-400">Thinking...</div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={send} className="p-4 border-t border-slate-200 dark:border-slate-700 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Career Copilot..."
            aria-label="Ask Career Copilot"
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
