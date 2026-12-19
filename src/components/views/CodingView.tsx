import React, { useState } from 'react';
import { Lightbulb, Play, Send } from 'lucide-react';
import { CODING_PROBLEMS } from '../../data/seed';
import { runLocalSql, type SqlExecutionResult } from '../../lib/sqlRunner';
import { useApp } from '../../context/AppContext';

export function CodingView() {
  const { state, judge0Configured, addCodingSubmission, notify } = useApp();
  const [selectedLang, setSelectedLang] = useState<'all' | 'sql' | 'python' | 'javascript' | 'java'>('all');
  const filteredProblems = CODING_PROBLEMS.filter(
    (p) => selectedLang === 'all' || p.language === selectedLang
  );
  const [activeId, setActiveId] = useState(CODING_PROBLEMS[0].id);
  const problem = CODING_PROBLEMS.find((p) => p.id === activeId) || CODING_PROBLEMS[0];

  const [codeByProblem, setCodeByProblem] = useState<Record<string, string>>({});
  const code = codeByProblem[problem.id] ?? problem.starterCode;

  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [remoteOutput, setRemoteOutput] = useState<{ status?: string; stdout?: string; stderr?: string } | null>(null);
  const [aiHint, setAiHint] = useState('');
  const [aiReview, setAiReview] = useState<{
    passed: boolean;
    score: number;
    feedback: string;
    timeComplexity: string;
    spaceComplexity: string;
    edgeCasesMissed: string[];
    improvements: string[];
    executedInSandbox: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSelectProblem = (id: string) => {
    setActiveId(id);
    setSqlResult(null);
    setRemoteOutput(null);
    setAiHint('');
    setAiReview(null);
    setError('');
  };

  const handleRun = async () => {
    setError('');
    setRemoteOutput(null);
    if (problem.language === 'sql') {
      const res = await runLocalSql(code);
      setSqlResult(res);
      if (!res.error) notify(`SQL executed in ${res.runtimeMs} ms (${res.rowCount} rows).`, 'success');
      return;
    }

    if (judge0Configured) {
      setBusy(true);
      try {
        const resp = await fetch('/api/code/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: problem.language, code }),
        });
        const data = await resp.json();
        setRemoteOutput(data);
      } catch {
        setError('Could not reach remote execution sandbox.');
      } finally {
        setBusy(false);
      }
    } else {
      setRemoteOutput({
        status: 'Remote execution sandbox not configured',
        stdout:
          'For security, Python/Java/JS code is never executed directly on the app server. Click "Submit for AI Review" for static complexity & edge-case analysis, or configure JUDGE0_API_URL in your server environment.',
      });
    }
  };

  const handleHint = async () => {
    setBusy(true);
    setError('');
    try {
      const resp = await fetch('/api/ai/code/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: problem.title,
          problemDescription: problem.description,
          language: problem.language,
          code,
          mode: 'hint',
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not get hint.');
      setAiHint(data.hint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hint failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async () => {
    setBusy(true);
    setError('');
    try {
      let sqlSample: string | undefined;
      if (problem.language === 'sql') {
        const executed = sqlResult || (await runLocalSql(code));
        setSqlResult(executed);
        sqlSample = executed.error
          ? `ERROR: ${executed.error}`
          : JSON.stringify({ columns: executed.columns, rows: executed.rows.slice(0, 10) });
      }

      const resp = await fetch('/api/ai/code/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: problem.title,
          problemDescription: problem.description,
          language: problem.language,
          code,
          sqlExecutionSample: sqlSample,
          mode: 'review',
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Review failed.');

      const review = { ...data.review, executedInSandbox: Boolean(data.executedInSandbox) };
      setAiReview(review);
      addCodingSubmission({
        problemId: problem.id,
        problemTitle: problem.title,
        language: problem.language,
        code,
        passed: Boolean(review.passed),
        score: Number(review.score) || 0,
        feedback: review.feedback,
        timeComplexity: review.timeComplexity,
        spaceComplexity: review.spaceComplexity,
        createdAt: new Date().toISOString(),
      });
      notify(`Submission saved — score ${review.score}/100.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission review failed.');
    } finally {
      setBusy(false);
    }
  };

  const lines = code.split('\n');

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Coding Practice Room
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Real in-browser SQLite analytics execution for SQL · AI complexity &amp; edge-case review for Python, SQL, JS &amp; Java
          </p>
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
          {(['all', 'sql', 'python', 'javascript', 'java'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setSelectedLang(lang)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md uppercase transition-colors ${
                selectedLang === lang
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Problem Selector Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filteredProblems.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handleSelectProblem(p.id)}
            className={`px-3.5 py-2 rounded-lg border text-left shrink-0 transition-colors ${
              p.id === problem.id
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-xs font-semibold whitespace-nowrap">{p.title}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">
              {p.language} · {p.difficulty}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Problem Statement */}
        <section className="xl:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 uppercase">
              {problem.language} · {problem.topic} · {problem.difficulty}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {problem.title}
            </h2>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {problem.description}
          </p>

          {problem.schemaHint && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-600 dark:text-slate-300">
              {problem.schemaHint}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
              Constraints
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
              {problem.constraints.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            <strong>Hidden test focus:</strong> {problem.hiddenTestSummary}
          </div>

          {aiHint && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200">
              <strong>AI Interviewer Hint:</strong> {aiHint}
            </div>
          )}
        </section>

        {/* Code Editor & Output */}
        <section className="xl:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300 uppercase">
                {problem.language} editor
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleHint}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Hint
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRun}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90"
                >
                  <Play className="w-3.5 h-3.5" />
                  {problem.language === 'sql' ? 'Run SQL' : 'Run Code'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmitReview}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {busy ? 'Evaluating...' : 'Submit for AI Review'}
                </button>
              </div>
            </div>

            <div className="flex bg-[#0F172A] text-slate-100 font-mono text-[13px] leading-6 overflow-x-auto">
              <div
                aria-hidden="true"
                className="py-4 px-3 text-right select-none text-slate-500 border-r border-slate-800 tabular-nums"
              >
                {lines.map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                aria-label={`${problem.language} code editor`}
                value={code}
                spellCheck={false}
                onChange={(e) =>
                  setCodeByProblem((prev) => ({ ...prev, [problem.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const next = code.slice(0, start) + '  ' + code.slice(end);
                    setCodeByProblem((prev) => ({ ...prev, [problem.id]: next }));
                    requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = start + 2;
                    });
                  }
                }}
                rows={Math.max(12, lines.length + 1)}
                className="flex-1 p-4 bg-transparent text-slate-100 focus:outline-none resize-y min-w-[300px]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* SQL Output Table */}
          {sqlResult && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Query Result (SQLite WASM)
                </span>
                <span className="text-slate-500 tabular-nums">
                  {sqlResult.rowCount} rows · {sqlResult.runtimeMs} ms
                </span>
              </div>
              {sqlResult.error ? (
                <div className="p-4 text-xs font-mono text-red-600 dark:text-red-400">
                  {sqlResult.error}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-mono">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                      <tr>
                        {sqlResult.columns.map((col) => (
                          <th key={col} className="text-left px-3 py-2 font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {sqlResult.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3 py-2 text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums"
                            >
                              {cell === null ? 'NULL' : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {remoteOutput && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {remoteOutput.status}
              </div>
              {remoteOutput.stdout && (
                <pre className="font-mono whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                  {remoteOutput.stdout}
                </pre>
              )}
              {remoteOutput.stderr && (
                <pre className="font-mono whitespace-pre-wrap text-red-600 dark:text-red-400">
                  {remoteOutput.stderr}
                </pre>
              )}
            </div>
          )}

          {aiReview && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  AI Evaluation ({aiReview.executedInSandbox ? 'Sandbox-Backed' : 'Static Analysis Only'})
                </h3>
                <span className="text-sm font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {aiReview.score}/100 · {aiReview.passed ? 'Pass' : 'Needs revision'}
                </span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{aiReview.feedback}</p>
              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Time: {aiReview.timeComplexity} · Space: {aiReview.spaceComplexity}
              </div>
              {aiReview.improvements.length > 0 && (
                <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {aiReview.improvements.map((imp, idx) => (
                    <li key={idx}>{imp}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
