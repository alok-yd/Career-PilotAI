import React, { useRef, useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MemoryCategory, MentorMode } from '../../types';
import {
  calculateDailyCapacity,
  calculateRoadmapProgress,
  computeSkillProficiency,
  getLocalDateString,
} from '../../utils/career';

const MODES: Array<{ id: MentorMode; label: string; desc: string }> = [
  { id: 'career_mentor', label: 'Career Mentor', desc: 'Roadmaps, role fit & NCR job strategy' },
  { id: 'teacher', label: 'Teacher', desc: 'Step-by-step concept lessons' },
  { id: 'practice', label: 'Practice', desc: 'SQL, Python & DAX drills' },
  { id: 'doubt_solver', label: 'Doubt Solver', desc: 'Targeted conceptual Q&A' },
  { id: 'accountability', label: 'Accountability', desc: 'Direct check-ins on missed work' },
  { id: 'revision', label: 'Revision', desc: 'Active recall mini-checks' },
  { id: 'interview_coach', label: 'Interview Coach', desc: 'Rubric-based prep feedback' },
];

export function MentorView() {
  const {
    state,
    aiConfigured,
    addMentorMessage,
    addMemory,
    deleteMemory,
    notify,
  } = useApp();
  const [mode, setMode] = useState<MentorMode>('career_mentor');
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [memCat, setMemCat] = useState<MemoryCategory>('weak_topic');
  const [memSub, setMemSub] = useState('Power BI');
  const [memContent, setMemContent] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const sendPrompt = async (promptText: string, overrideMode?: MentorMode) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    const activeMode = overrideMode || mode;
    setError('');
    setInput('');
    addMentorMessage({
      role: 'user',
      mode: activeMode,
      content: clean,
      createdAt: new Date().toISOString(),
    });
    setLoading(true);
    setStreamingText('');

    try {
      const s1 = calculateRoadmapProgress(state.roadmapTasks, 1);
      const s2 = calculateRoadmapProgress(state.roadmapTasks, 2);
      const skills = computeSkillProficiency(state);
      const weakSkills = skills
        .filter((s) => s.score !== null && s.score < 60)
        .map((s) => `${s.skill} (${s.score}/100)`);
      const recentQuizSummary =
        state.quizAttempts.length > 0
          ? state.quizAttempts
              .slice(0, 3)
              .map((q) => `${q.subject}/${q.topic}: ${q.accuracyPercent}%`)
              .join('; ')
          : 'No quizzes taken yet';

      const resp = await fetch('/api/ai/mentor/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: activeMode,
          message: clean,
          model: state.profile.preferredModel,
          history: state.mentorMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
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
              .slice(0, 6)
              .map((t) => `${t.title} (${t.subject}, due ${t.dueDate})`),
            weakSkills,
            memoryNotes: state.mentorMemory.slice(0, 10).map((m) => `[${m.subject}] ${m.content}`),
            recentQuizSummary,
            activePage: 'mentor',
          },
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({ error: 'Mentor service unavailable.' }));
        throw new Error(errData.error || 'Mentor request failed.');
      }

      const reader = resp.body?.getReader();
      if (!reader) throw new Error('Stream unavailable.');
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';
        for (const chunk of lines) {
          if (!chunk.startsWith('data: ')) continue;
          const payload = JSON.parse(chunk.slice(6)) as { text?: string; error?: string };
          if (payload.error) throw new Error(payload.error);
          if (payload.text) {
            accumulated += payload.text;
            setStreamingText(accumulated);
          }
        }
      }

      addMentorMessage({
        role: 'assistant',
        mode: activeMode,
        content: accumulated || 'Please try rephrasing your question.',
        createdAt: new Date().toISOString(),
      });
      setStreamingText('');
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to AI Mentor.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memContent.trim()) return;
    addMemory({
      category: memCat,
      subject: memSub.trim() || 'General',
      content: memContent.trim(),
      updatedAt: getLocalDateString(),
    });
    setMemContent('');
    setShowMemoryForm(false);
    notify('Added to mentor memory.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Career Mentor
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Context-aware guidance using your live roadmap, skill evidence, and saved memory
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              sendPrompt(
                'Run my Start-of-Day check-in: review pending tasks, suggest realistic priorities for today, and pick one revision topic.',
                'accountability'
              )
            }
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Morning Check-in
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              sendPrompt(
                'Run my End-of-Day reflection: ask what I completed, how long it took, what felt difficult, and how to plan tomorrow.',
                'accountability'
              )
            }
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Evening Check-in
          </button>
        </div>
      </div>

      {!aiConfigured && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200">
          AI Mentor needs a Gemini API key configured in <strong>Settings &gt; Secrets</strong> to generate live responses. You can still view and manage your structured Mentor Memory on the right.
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            title={m.desc}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              mode === m.id
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-300'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Chat Panel */}
        <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[560px]">
          <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            Active mode: <strong className="text-slate-800 dark:text-slate-200">{MODES.find((m) => m.id === mode)?.label}</strong> — {MODES.find((m) => m.id === mode)?.desc}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {state.mentorMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 capitalize">
                      {msg.mode.replace('_', ' ')} mode
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            ))}
            {streamingText && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100">
                  {streamingText}
                </div>
              </div>
            )}
            {loading && !streamingText && (
              <div className="text-xs text-slate-500 dark:text-slate-400">Mentor is drafting a response...</div>
            )}
            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about DAX, SQL window functions, projects, or placement prep..."
              aria-label="Message AI Mentor"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to AI Mentor"
              className="px-4 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* Editable Mentor Memory */}
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[560px]">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Mentor Memory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structured learning context
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMemoryForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          {showMemoryForm && (
            <form onSubmit={handleAddMemory} className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex gap-2">
                <select
                  value={memCat}
                  onChange={(e) => setMemCat(e.target.value as MemoryCategory)}
                  className="flex-1 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="weak_topic">Weak topic</option>
                  <option value="known_topic">Known topic</option>
                  <option value="repeated_mistake">Repeated mistake</option>
                  <option value="preference">Preference</option>
                  <option value="recent_study">Recent study</option>
                  <option value="goal">Goal</option>
                </select>
                <input
                  type="text"
                  value={memSub}
                  onChange={(e) => setMemSub(e.target.value)}
                  placeholder="Subject"
                  className="w-28 px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <textarea
                rows={2}
                required
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Remember that I struggle with CALCULATE filter overrides..."
                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="submit"
                className="w-full py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Save Memory Note
              </button>
            </form>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {state.mentorMemory.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                    {item.subject} · {item.category.replace('_', ' ')}
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">
                    {item.content}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMemory(item.id)}
                  aria-label={`Delete memory ${item.subject}`}
                  className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
