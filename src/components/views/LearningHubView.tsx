import React, { useState } from 'react';
import { Upload, RotateCw, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { QuizQuestion } from '../../types';
import { getLocalDateString, scheduleNextFlashcardReview } from '../../utils/career';

const DA_SUBJECTS = [
  'Advanced Excel',
  'SQL',
  'Python',
  'Pandas',
  'NumPy',
  'Statistics',
  'Power BI',
  'Business Analytics',
];
const AI_SUBJECTS = [
  'Mathematics',
  'Machine Learning',
  'Deep Learning',
  'PyTorch',
  'Generative AI',
  'Transformers',
  'RAG',
  'MLOps',
  'Cloud Deployment',
];

export function LearningHubView() {
  const {
    state,
    addFlashcards,
    updateFlashcard,
    deleteFlashcard,
    addQuizAttempt,
    addNote,
    notify,
  } = useApp();
  const [tab, setTab] = useState<'flashcards' | 'quiz' | 'documents'>('flashcards');
  const [subject, setSubject] = useState('Power BI');
  const [topic, setTopic] = useState('DAX CALCULATE and FILTER');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>(
    'intermediate'
  );

  // Flashcards state
  const [reviewIdx, setReviewIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState('');

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizStartMs, setQuizStartMs] = useState(0);

  // Document Q&A state
  const [docName, setDocName] = useState('');
  const [docMime, setDocMime] = useState('text/plain');
  const [docText, setDocText] = useState('');
  const [docBase64, setDocBase64] = useState('');
  const [docQuestion, setDocQuestion] = useState('Extract the key definitions and create 5 interview takeaways.');
  const [docAnswer, setDocAnswer] = useState('');

  const todayIso = getLocalDateString();
  const dueCards = state.flashcards.filter((f) => f.nextReviewDate <= todayIso);
  const activeDeck = dueCards.length > 0 ? dueCards : state.flashcards;
  const currentCard = activeDeck[reviewIdx % Math.max(1, activeDeck.length)];

  const handleGenerateFlashcards = async () => {
    setGenLoading(true);
    setGenError('');
    try {
      const resp = await fetch('/api/ai/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, topic, count: 4, model: state.profile.preferredModel }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Flashcard generation failed.');
      addFlashcards(
        (data.cards || []).map((c: { front: string; back: string; difficulty: 'beginner' | 'intermediate' | 'advanced' }) => ({
          subject,
          topic,
          front: c.front,
          back: c.back,
          difficulty: c.difficulty,
          intervalDays: 1,
          easeFactor: 2.5,
          reviewCount: 0,
          nextReviewDate: todayIso,
          sourceType: 'ai' as const,
        }))
      );
      notify(`Generated ${data.cards.length} flashcards for ${subject}.`, 'success');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleRateCard = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!currentCard) return;
    const updated = scheduleNextFlashcardReview(currentCard, rating, todayIso);
    updateFlashcard(currentCard.id, updated);
    setFlipped(false);
    setReviewIdx((prev) => prev + 1);
    notify(`Next review scheduled in ${updated.intervalDays} day(s).`, 'info');
  };

  const handleGenerateQuiz = async () => {
    setGenLoading(true);
    setGenError('');
    setQuizSubmitted(false);
    setAnswers({});
    try {
      const resp = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          topic,
          difficulty,
          count: 5,
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Quiz generation failed.');
      setQuizQuestions(data.questions || []);
      setQuizStartMs(Date.now());
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setGenLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (quizQuestions.length === 0) return;
    const correctCount = quizQuestions.filter((q) => answers[q.id] === q.correctIndex).length;
    const accuracyPercent = Math.round((correctCount / quizQuestions.length) * 100);
    const timeSeconds = Math.max(5, Math.round((Date.now() - quizStartMs) / 1000));
    setQuizSubmitted(true);
    addQuizAttempt({
      subject,
      topic,
      totalQuestions: quizQuestions.length,
      correctCount,
      accuracyPercent,
      timeSeconds,
      createdAt: new Date().toISOString(),
    });
    notify(`Quiz graded: ${correctCount}/${quizQuestions.length} (${accuracyPercent}%).`, 'success');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setGenError('File size must be under 5 MB.');
      return;
    }
    setDocName(file.name);
    setDocMime(file.type || 'text/plain');
    setGenError('');
    if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        setDocBase64(res.split(',')[1] || '');
        setDocText('');
      };
      reader.readAsDataURL(file);
    } else {
      const text = await file.text();
      setDocText(text.slice(0, 15000));
      setDocBase64('');
    }
  };

  const handleAnalyzeDoc = async () => {
    if (!docName || (!docText && !docBase64)) {
      setGenError('Upload a PDF, image, TXT, CSV, or MD file first.');
      return;
    }
    setGenLoading(true);
    setGenError('');
    try {
      const resp = await fetch('/api/ai/document/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: docName,
          mimeType: docMime,
          textContent: docText || undefined,
          base64Data: docBase64 || undefined,
          question: docQuestion,
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Document analysis failed.');
      setDocAnswer(data.answer);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Learning Hub
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Spaced-repetition flashcards (1 / 3 / 7 / 14 / 30 days), active-recall quizzes, and source-grounded document study
          </p>
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
          {(
            [
              { id: 'flashcards', label: `Flashcards (${dueCards.length} due)` },
              { id: 'quiz', label: 'AI Quizzes' },
              { id: 'documents', label: 'Document Tutor' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic Selector */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Subject Track
          </label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            <optgroup label="Data Analyst">
              {DA_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </optgroup>
            <optgroup label="AI / ML Engineering">
              {AI_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Specific Topic
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Difficulty
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>

      {genError && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {genError}
        </div>
      )}

      {tab === 'flashcards' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {dueCards.length > 0
                  ? `${dueCards.length} card(s) due for review today`
                  : 'All caught up — reviewing full deck'}
              </div>
              <button
                type="button"
                disabled={genLoading}
                onClick={handleGenerateFlashcards}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {genLoading ? 'Generating...' : 'Generate AI Flashcards'}
              </button>
            </div>

            {currentCard ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full min-h-[220px] p-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col items-center justify-center text-center transition-colors hover:border-blue-300"
                >
                  <div className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-3">
                    {currentCard.subject} · {currentCard.topic} · {flipped ? 'Answer' : 'Prompt'}
                  </div>
                  <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed max-w-xl">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <RotateCw className="w-3.5 h-3.5" />
                    Click card to flip
                  </span>
                </button>

                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'again', label: 'Again (1d)', cls: 'border-red-200 text-red-700 dark:border-red-800 dark:text-red-300' },
                      { id: 'hard', label: 'Hard', cls: 'border-amber-200 text-amber-700 dark:border-amber-800 dark:text-amber-300' },
                      { id: 'good', label: 'Good', cls: 'border-blue-200 text-blue-700 dark:border-blue-800 dark:text-blue-300' },
                      { id: 'easy', label: 'Easy', cls: 'border-emerald-200 text-emerald-700 dark:border-emerald-800 dark:text-emerald-300' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleRateCard(btn.id)}
                      className={`py-2.5 text-xs font-semibold rounded-lg border bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center py-12">
                No flashcards yet. Click Generate AI Flashcards above.
              </p>
            )}
          </section>

          <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col max-h-[420px]">
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Deck ({state.flashcards.length} cards)
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {state.flashcards.map((c) => (
                <div key={c.id} className="px-4 py-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {c.front}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {c.subject} · Next: {c.nextReviewDate} ({c.intervalDays}d)
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete flashcard"
                    onClick={() => deleteFlashcard(c.id)}
                    className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Graded attempts automatically feed your real skill proficiency bars and AI recommendations.
            </p>
            <button
              type="button"
              disabled={genLoading}
              onClick={handleGenerateQuiz}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              {genLoading ? 'Generating Quiz...' : 'Generate 5-Question Quiz'}
            </button>
          </div>

          {quizQuestions.length > 0 && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              {quizQuestions.map((q, qIdx) => (
                <div key={q.id} className="p-5 space-y-3">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {qIdx + 1}. {q.question}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const selected = answers[q.id] === oIdx;
                      const isCorrect = quizSubmitted && oIdx === q.correctIndex;
                      const isWrong = quizSubmitted && selected && oIdx !== q.correctIndex;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={quizSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                              : isWrong
                              ? 'border-red-400 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                              : selected
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}
              {!quizSubmitted && (
                <div className="p-5 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    className="px-5 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    Submit &amp; Grade Quiz
                  </button>
                </div>
              )}
            </div>
          )}

          {state.quizAttempts.length > 0 && (
            <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Recent Quiz Attempts
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {state.quizAttempts.slice(0, 6).map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 tabular-nums">
                    <div>
                      <span className="font-medium text-slate-900 dark:text-slate-100">{a.subject}</span>
                      <span className="text-slate-500 dark:text-slate-400"> · {a.topic}</span>
                    </div>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {a.correctCount}/{a.totalQuestions} ({a.accuracyPercent}%)
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'documents' && (
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Source-Grounded Document Tutor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upload PDF notes, TXT, CSV, MD, or handwritten note photos (max 5 MB). AI responses separate source facts from general explanations.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-blue-400 transition-colors">
            <Upload className="w-6 h-6 text-slate-400 mb-2" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {docName || 'Choose a file to upload'}
            </span>
            <span className="text-xs text-slate-500 mt-1">PDF, PNG, JPG, TXT, CSV, or MD</span>
            <input
              type="file"
              accept=".pdf,.txt,.csv,.md,.png,.jpg,.jpeg,.webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={docQuestion}
              onChange={(e) => setDocQuestion(e.target.value)}
              className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={genLoading}
              onClick={handleAnalyzeDoc}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              {genLoading ? 'Analyzing...' : 'Ask Document'}
            </button>
          </div>

          {docAnswer && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Source-grounded output for {docName}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    addNote({
                      title: `Summary: ${docName}`,
                      subject,
                      sourceKind: 'uploaded',
                      content: docAnswer,
                      sourceFileName: docName,
                      tags: ['document', subject.toLowerCase()],
                      updatedAt: todayIso,
                    })
                  }
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Save to Notes Library
                </button>
              </div>
              <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {docAnswer}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
