import React, { useState } from 'react';
import { CloudUpload, Download, Moon, Sun, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CareerStatus } from '../../types';

export function SettingsView() {
  const {
    state,
    user,
    cloudSyncing,
    updateProfile,
    toggleTheme,
    syncNow,
    exportDataJson,
    resetAllData,
    toggleReminder,
    deleteReminder,
    notify,
  } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const json = exportDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careerpilot-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Workspace exported as JSON.', 'success');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Changing your actual joining date automatically shifts all Stage 2 AI/ML roadmap deadlines
        </p>
      </div>

      {/* Career Profile */}
      <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/avatar_alok_1797702051775.jpg"
            alt={state.profile.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {state.profile.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {state.profile.education} · Best language: {state.profile.bestLanguage} · SQL: {state.profile.sqlLevel}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={state.profile.name}
              onChange={(e) => updateProfile({ name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Education
            </label>
            <input
              type="text"
              value={state.profile.education}
              onChange={(e) => updateProfile({ education: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Employment Status
            </label>
            <select
              value={state.profile.currentStatus}
              onChange={(e) => updateProfile({ currentStatus: e.target.value as CareerStatus })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="student">Student / Fresher ({state.profile.preEmploymentHours}h/day)</option>
              <option value="job_searching">Job Searching ({state.profile.preEmploymentHours}h/day)</option>
              <option value="employed">Employed ({state.profile.postEmploymentHours}h/day)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Primary Target Role
            </label>
            <input
              type="text"
              value={state.profile.targetRole}
              onChange={(e) => updateProfile({ targetRole: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="prep-start-date"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Stage 1 Prep Start Date
            </label>
            <input
              id="prep-start-date"
              type="date"
              value={state.profile.prepStartDate}
              onChange={(e) => {
                updateProfile({ prepStartDate: e.target.value });
                notify('Stage 1 dates recalculated.', 'info');
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="joining-date"
              className="block text-xs font-medium text-blue-700 dark:text-blue-400 mb-1"
            >
              Actual Joining Date (Shifts Stage 2 AI/ML)
            </label>
            <input
              id="joining-date"
              type="date"
              value={state.profile.joiningDate}
              onChange={(e) => {
                updateProfile({ joiningDate: e.target.value });
                notify(`Stage 2 AI/ML timeline shifted to start ${e.target.value}.`, 'success');
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-blue-300 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-950/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Pre-Employment Daily Hours
            </label>
            <input
              type="number"
              min={1}
              max={14}
              step={0.5}
              value={state.profile.preEmploymentHours}
              onChange={(e) => updateProfile({ preEmploymentHours: Number(e.target.value) || 8 })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Post-Employment Daily Hours
            </label>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={state.profile.postEmploymentHours}
              onChange={(e) => updateProfile({ postEmploymentHours: Number(e.target.value) || 3.5 })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Current CTC (₹ LPA)
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={state.profile.currentCtcLpa}
              onChange={(e) => updateProfile({ currentCtcLpa: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Ambitious Salary Target (₹ LPA)
            </label>
            <input
              type="number"
              min={1}
              step={1}
              value={state.profile.salaryTargetLpa}
              onChange={(e) => updateProfile({ salaryTargetLpa: Number(e.target.value) || 20 })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Appearance, AI Model & Privacy */}
      <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Preferences &amp; Privacy
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Appearance Theme
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Light mode (default) or soft navy dark mode
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {state.profile.theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                Switch to Dark Mode
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" />
                Switch to Light Mode
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Default AI Model
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Used for mentoring, quiz generation, and interview evaluation
            </div>
          </div>
          <select
            value={state.profile.preferredModel}
            onChange={(e) => updateProfile({ preferredModel: e.target.value })}
            aria-label="Default AI model"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="gemini-helium">Gemini Helium (Recommended)</option>
            <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Fastest)</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
          <span className="text-sm text-slate-800 dark:text-slate-200">
            Save mock interview transcripts for review
          </span>
          <input
            type="checkbox"
            checked={state.profile.privacySaveTranscripts}
            onChange={(e) => updateProfile({ privacySaveTranscripts: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
          <span className="text-sm text-slate-800 dark:text-slate-200">
            Show transcript-only speaking pace &amp; filler-word feedback
          </span>
          <input
            type="checkbox"
            checked={state.profile.privacyVoiceFeedback}
            onChange={(e) => updateProfile({ privacyVoiceFeedback: e.target.checked })}
            className="rounded border-slate-300 text-blue-600"
          />
        </label>
      </section>

      {/* Reminders */}
      <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Reminders
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {state.reminders.map((r) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={() => toggleReminder(r.id, 'enabled')}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span className="text-slate-800 dark:text-slate-200">{r.title}</span>
                <span className="text-xs text-slate-400 tabular-nums">{r.dueDate}</span>
              </label>
              <button
                type="button"
                aria-label="Delete reminder"
                onClick={() => deleteReminder(r.id)}
                className="p-1 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Data Sync, Export & Reset */}
      <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!user || cloudSyncing}
            onClick={syncNow}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            {cloudSyncing ? 'Syncing...' : user ? 'Sync to Cloud' : 'Sign in to Cloud Sync'}
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            Reset Local Workspace
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-red-600 dark:text-red-400">Reset all local data?</span>
            <button
              type="button"
              onClick={() => {
                resetAllData();
                setConfirmReset(false);
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
