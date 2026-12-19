import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ApplicationStatus } from '../../types';
import { getLocalDateString } from '../../utils/career';

const STATUS_COLUMNS: Array<{ id: ApplicationStatus; label: string }> = [
  { id: 'saved', label: 'Saved' },
  { id: 'to_apply', label: 'To Apply' },
  { id: 'applied', label: 'Applied' },
  { id: 'assessment', label: 'Assessment' },
  { id: 'interview_scheduled', label: 'Interview Scheduled' },
  { id: 'technical_round', label: 'Technical Round' },
  { id: 'hr_round', label: 'HR Round' },
  { id: 'offer_received', label: 'Offer Received' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'withdrawn', label: 'Withdrawn' },
];

export function JobsView() {
  const { state, addJob, updateJob, deleteJob } = useApp();
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [showAdd, setShowAdd] = useState(false);

  const [company, setCompany] = useState('');
  const [role, setRole] = useState('Junior Data Analyst');
  const [location, setLocation] = useState('Noida');
  const [jobUrl, setJobUrl] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('applied');
  const [salaryRange, setSalaryRange] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    addJob({
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || 'Noida',
      jobUrl: jobUrl.trim(),
      dateApplied: getLocalDateString(),
      resumeVersion: 'DA-v1',
      status,
      recruiterContact: '',
      referralDetails: '',
      interviewDate: '',
      salaryRange: salaryRange.trim(),
      followUpDate,
      notes: notes.trim(),
    });
    setCompany('');
    setJobUrl('');
    setSalaryRange('');
    setNotes('');
    setShowAdd(false);
  };

  const targetCount = state.profile.applicationTarget || 300;
  const pct = Math.min(100, Math.round((state.jobApplications.length / targetCount) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Job Application Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            Preferred NCR focus: {state.profile.preferredLocations.join(', ')} · {state.jobApplications.length}/{targetCount} target applications ({pct}%)
          </p>
        </div>
        <div className="flex gap-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 gap-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Kanban
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Application
          </button>
        </div>
      </div>

      {/* Sprint Progress Bar */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-2 tabular-nums">
          <span>Placement Sprint Target ({targetCount} tailored applications)</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{pct}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            placeholder="Company name"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            required
            placeholder="Role (e.g. Junior Data Analyst)"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="Noida">Noida</option>
            <option value="Gurugram">Gurugram</option>
            <option value="Delhi">Delhi</option>
            <option value="Delhi NCR (Hybrid)">Delhi NCR (Hybrid)</option>
            <option value="Remote">Remote</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {STATUS_COLUMNS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <input
            type="url"
            placeholder="Job URL (optional)"
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Salary range (optional)"
            value={salaryRange}
            onChange={(e) => setSalaryRange(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="date"
            aria-label="Follow-up date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Referral / notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <div className="md:col-span-4 flex justify-end gap-2">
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
              Save Application
            </button>
          </div>
        </form>
      )}

      {viewMode === 'table' ? (
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {state.jobApplications.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No job applications logged yet.
              </p>
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className="mt-3 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Log First Application
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">Company</th>
                    <th className="text-left px-4 py-2.5 font-medium">Role</th>
                    <th className="text-left px-4 py-2.5 font-medium">Location</th>
                    <th className="text-left px-4 py-2.5 font-medium">Applied</th>
                    <th className="text-left px-4 py-2.5 font-medium">Status</th>
                    <th className="text-right px-4 py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.jobApplications.map((job) => (
                    <tr key={job.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {job.company}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{job.role}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{job.location}</td>
                      <td className="px-4 py-3 text-slate-500 tabular-nums whitespace-nowrap">
                        {job.dateApplied}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Status for ${job.company}`}
                          value={job.status}
                          onChange={(e) =>
                            updateJob(job.id, { status: e.target.value as ApplicationStatus })
                          }
                          className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete ${job.company}`}
                          onClick={() => deleteJob(job.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {STATUS_COLUMNS.slice(0, 8).map((col) => {
            const colJobs = state.jobApplications.filter((j) => j.status === col.id);
            return (
              <div
                key={col.id}
                className="w-[240px] shrink-0 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 px-1">
                  <span>{col.label}</span>
                  <span className="tabular-nums text-slate-400">{colJobs.length}</span>
                </div>
                {colJobs.length === 0 ? (
                  <div className="text-[11px] text-slate-400 p-2">Empty</div>
                ) : (
                  colJobs.map((j) => (
                    <div
                      key={j.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {j.company}
                      </div>
                      <div className="text-[11px] text-slate-500">{j.role} · {j.location}</div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
