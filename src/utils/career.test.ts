import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonthsIso,
  analyzeSpeechTranscript,
  calculateRoadmapProgress,
  calculateStreak,
  computePhaseDateWindow,
  computeRoleReadiness,
  recalculateRoadmapDates,
  scheduleNextFlashcardReview,
} from './career';
import { INITIAL_STATE } from '../data/seed';

test('addMonthsIso handles year rollovers and clamps day of month', () => {
  assert.equal(addMonthsIso('2027-08-01', 3), '2027-11-01');
  assert.equal(addMonthsIso('2027-10-01', 5), '2028-03-01');
  assert.equal(addMonthsIso('2027-01-31', 1), '2027-02-28');
});

test('computePhaseDateWindow builds readable month labels from joiningDate', () => {
  const window = computePhaseDateWindow('2027-10-01', 0, 2);
  assert.equal(window.startIso, '2027-10-01');
  assert.equal(window.endIso, '2027-12-01');
  assert.match(window.label, /Oct 2027/);
  assert.match(window.label, /Dec 2027/);
});

test('recalculateRoadmapDates shifts Stage 2 dynamically without altering Stage 1', () => {
  const updated = recalculateRoadmapDates(
    INITIAL_STATE.roadmapTasks,
    '2027-03-01',
    '2027-11-01'
  );
  const s1First = updated.find((t) => t.stage === 1 && t.monthOffsetEnd === 0);
  const s2First = updated.find((t) => t.stage === 2 && t.monthOffsetEnd === 2);
  assert.equal(s1First?.dueDate, '2027-03-01');
  assert.equal(s2First?.dueDate, '2028-01-01');
});

test('calculateRoadmapProgress computes exact completion percentage', () => {
  const sample = INITIAL_STATE.roadmapTasks.slice(0, 4).map((t, i) => ({
    ...t,
    status: i < 2 ? ('completed' as const) : ('pending' as const),
  }));
  const progress = calculateRoadmapProgress(sample);
  assert.equal(progress.total, 4);
  assert.equal(progress.completed, 2);
  assert.equal(progress.percent, 50);
});

test('computeRoleReadiness starts honestly at 0 with zero completed evidence', () => {
  const readiness = computeRoleReadiness(INITIAL_STATE);
  assert.equal(readiness.dataAnalyst, 0);
  assert.equal(readiness.mlEngineer, 0);
  assert.equal(readiness.stage1Percent, 0);
});

test('calculateStreak counts consecutive days with >= 15 minutes studied', () => {
  const streak = calculateStreak(
    [
      {
        id: '1',
        subject: 'SQL',
        taskTitle: 'CTEs',
        mode: 'pomodoro',
        plannedMinutes: 45,
        actualMinutes: 45,
        notes: '',
        date: '2026-12-19',
        completedAt: '2026-12-19T10:00:00Z',
      },
      {
        id: '2',
        subject: 'Power BI',
        taskTitle: 'DAX',
        mode: 'custom',
        plannedMinutes: 60,
        actualMinutes: 30,
        notes: '',
        date: '2026-12-18',
        completedAt: '2026-12-18T10:00:00Z',
      },
      {
        id: '3',
        subject: 'Excel',
        taskTitle: 'XLOOKUP',
        mode: 'custom',
        plannedMinutes: 10,
        actualMinutes: 10, // under 15m threshold
        notes: '',
        date: '2026-12-17',
        completedAt: '2026-12-17T10:00:00Z',
      },
    ],
    '2026-12-19'
  );
  assert.equal(streak, 2);
});

test('scheduleNextFlashcardReview follows 1, 3, 7, 14, 30 day progression', () => {
  const card = INITIAL_STATE.flashcards[0];
  const r1 = scheduleNextFlashcardReview({ ...card, intervalDays: 1 }, 'good', '2026-12-19');
  assert.equal(r1.intervalDays, 3);
  assert.equal(r1.nextReviewDate, '2026-12-22');
  const r2 = scheduleNextFlashcardReview(r1, 'good', '2026-12-22');
  assert.equal(r2.intervalDays, 7);
  const reset = scheduleNextFlashcardReview(r2, 'again', '2026-12-29');
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.nextReviewDate, '2026-12-30');
});

test('analyzeSpeechTranscript detects filler words and speaking pace', () => {
  const analysis = analyzeSpeechTranscript(
    'Um I think like SQL window functions are basically very useful for ranking revenue by month uh yeah',
    12
  );
  assert.equal(analysis.totalFillers, 4);
  assert.equal(analysis.fillerWords['um'], 1);
  assert.equal(analysis.fillerWords['like'], 1);
  assert.equal(analysis.fillerWords['basically'], 1);
  assert.equal(analysis.fillerWords['uh'], 1);
  assert.ok(analysis.wordsPerMinute > 0);
});
