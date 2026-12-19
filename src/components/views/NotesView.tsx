import React, { useState } from 'react';
import { ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { CURATED_RESOURCES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { NoteSourceKind } from '../../types';
import { getLocalDateString } from '../../utils/career';

export function NotesView() {
  const { state, addNote, deleteNote } = useApp();
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | NoteSourceKind>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('SQL');
  const [content, setContent] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');

  const filteredNotes = state.notes.filter((n) => {
    if (kindFilter !== 'all' && n.sourceKind !== kindFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q)
    );
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    addNote({
      title: title.trim(),
      subject,
      sourceKind: 'personal',
      content: content.trim(),
      codeSnippet: codeSnippet.trim() || undefined,
      tags: [subject.toLowerCase()],
      updatedAt: getLocalDateString(),
    });
    setTitle('');
    setContent('');
    setCodeSnippet('');
    setShowAdd(false);
  };

  const sourceLabel = (kind: NoteSourceKind) =>
    kind === 'personal'
      ? 'Personal note'
      : kind === 'uploaded'
      ? 'Uploaded source'
      : 'AI explanation';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Notes &amp; Resource Library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Clearly separates personal notes, uploaded source extracts, and AI-generated explanations
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Note
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, subjects, or concepts..."
            aria-label="Search notes"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B]"
          />
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'personal', label: 'Personal' },
              { id: 'uploaded', label: 'Uploaded' },
              { id: 'ai_generated', label: 'AI' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setKindFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                kindFilter === f.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Note title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {['SQL', 'Excel', 'Power BI', 'Python', 'Statistics', 'Machine Learning', 'Generative AI', 'MLOps'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                )
              )}
            </select>
          </div>
          <textarea
            required
            rows={3}
            placeholder="Write your personal summary or insight..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <textarea
            rows={3}
            placeholder="Optional SQL / Python / DAX snippet..."
            value={codeSnippet}
            onChange={(e) => setCodeSnippet(e.target.value)}
            className="w-full px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              Save Note
            </button>
          </div>
        </form>
      )}

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredNotes.map((n) => (
          <article
            key={n.id}
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {n.subject} · {sourceLabel(n.sourceKind)} · {n.updatedAt}
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {n.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label={`Delete ${n.title}`}
                onClick={() => deleteNote(n.id)}
                className="p-1 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {n.content}
            </p>
            {n.codeSnippet && (
              <pre className="p-3 rounded-lg bg-[#0F172A] text-slate-100 font-mono text-xs overflow-x-auto">
                {n.codeSnippet}
              </pre>
            )}
          </article>
        ))}
        {filteredNotes.length === 0 && (
          <div className="md:col-span-2 p-8 text-center text-sm text-slate-500 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl">
            No notes match your search filter.
          </div>
        )}
      </div>

      {/* Curated Official Resources */}
      <section className="space-y-3 pt-2">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Recommended Official Documentation &amp; Guides
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {CURATED_RESOURCES.map((res) => (
            <a
              key={res.id}
              href={res.url}
              target="_blank"
              rel="noreferrer"
              className="group bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 hover:border-blue-400 rounded-xl p-4 transition-colors flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{res.topic} · {res.difficulty} · {res.duration}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 group-hover:text-blue-600" />
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  {res.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {res.description}
                </p>
              </div>
              <div className="text-[11px] text-blue-700 dark:text-blue-400">{res.reason}</div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
