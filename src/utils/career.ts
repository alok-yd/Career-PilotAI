import type {
  CareerPilotState,
  Flashcard,
  RoadmapTask,
  SkillReadinessItem,
  StudySession,
} from '../types';

export function addMonthsIso(baseDateIso: string, monthsToAdd: number): string {
  const parts = baseDateIso.split('-').map(Number);
  const year = parts[0] || 2027;
  const month = (parts[1] || 3) - 1;
  const day = parts[2] || 1;
  const dt = new Date(Date.UTC(year, month + monthsToAdd, 1));
  const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  dt.setUTCDate(Math.min(day, lastDay));
  return dt.toISOString().slice(0, 10);
}

export function formatMonthYear(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function computePhaseDateWindow(
  anchorDateIso: string,
  monthOffsetStart: number,
  monthOffsetEnd: number
): { startIso: string; endIso: string; label: string } {
  const startIso = addMonthsIso(anchorDateIso, monthOffsetStart);
  const endIso = addMonthsIso(anchorDateIso, monthOffsetEnd);
  const startLabel = formatMonthYear(startIso);
  const endLabel = formatMonthYear(endIso);
  return {
    startIso,
    endIso,
    label: startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`,
  };
}

export function recalculateRoadmapDates(
  tasks: RoadmapTask[],
  prepStartDate: string,
  joiningDate: string
): RoadmapTask[] {
  return tasks.map((task) => {
    const anchor = task.stage === 1 ? prepStartDate : joiningDate;
    const dueDate = addMonthsIso(anchor, task.monthOffsetEnd);
    return {
      ...task,
      dueDate: task.status === 'completed' ? task.dueDate : dueDate,
    };
  });
}

export function calculateRoadmapProgress(tasks: RoadmapTask[], stage?: 1 | 2): {
  total: number;
  completed: number;
  percent: number;
} {
  const filtered = stage ? tasks.filter((t) => t.stage === stage) : tasks;
  const total = filtered.length;
  const completed = filtered.filter((t) => t.status === 'completed').length;
  return {
    total,
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function calculateDailyCapacity(state: CareerPilotState): number {
  return state.profile.currentStatus === 'employed'
    ? state.profile.postEmploymentHours
    : state.profile.preEmploymentHours;
}

export function getLocalDateString(date = new Date()): string {
  // Format in Asia/Kolkata timezone cleanly
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function calculateStreak(sessions: StudySession[], todayIso: string): number {
  if (sessions.length === 0) return 0;
  const activeDates = new Set(sessions.filter((s) => s.actualMinutes >= 15).map((s) => s.date));
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date(`${todayIso}T00:00:00Z`);
  if (!activeDates.has(todayIso)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (activeDates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function getWeeklyHoursData(
  sessions: StudySession[],
  dailyPlannedHours: number,
  todayIso: string
): Array<{ day: string; date: string; planned: number; actual: number }> {
  const result: Array<{ day: string; date: string; planned: number; actual: number }> = [];
  const today = new Date(`${todayIso}T00:00:00Z`);
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(today);
    dt.setUTCDate(today.getUTCDate() - i);
    const iso = dt.toISOString().slice(0, 10);
    const mins = sessions
      .filter((s) => s.date === iso)
      .reduce((acc, s) => acc + s.actualMinutes, 0);
    result.push({
      day: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      date: iso,
      planned: Number(dailyPlannedHours.toFixed(1)),
      actual: Number((mins / 60).toFixed(2)),
    });
  }
  return result;
}

export function computeSkillProficiency(state: CareerPilotState): SkillReadinessItem[] {
  const trackedSkills = [
    'SQL',
    'Excel',
    'Power BI',
    'Python',
    'Statistics',
    'Business Analytics',
    'Machine Learning',
    'Deep Learning',
    'Generative AI',
    'MLOps',
  ];

  return trackedSkills.map((skill) => {
    const norm = skill.toLowerCase();
    const skillTasks = state.roadmapTasks.filter((t) =>
      t.subject.toLowerCase().includes(norm)
    );
    const taskDone = skillTasks.filter((t) => t.status === 'completed').length;
    const taskRatio = skillTasks.length > 0 ? taskDone / skillTasks.length : 0;

    const skillQuizzes = state.quizAttempts.filter((q) =>
      q.subject.toLowerCase().includes(norm)
    );
    const quizAvg =
      skillQuizzes.length > 0
        ? skillQuizzes.reduce((acc, q) => acc + q.accuracyPercent, 0) / skillQuizzes.length
        : null;

    const skillSubs = state.codingSubmissions.filter(
      (c) => c.language.toLowerCase() === norm || c.problemTitle.toLowerCase().includes(norm)
    );
    const codingAvg =
      skillSubs.length > 0
        ? skillSubs.reduce((acc, c) => acc + c.score, 0) / skillSubs.length
        : null;

    const skillSessions = state.studySessions.filter((s) =>
      s.subject.toLowerCase().includes(norm)
    );

    const evidenceCount =
      taskDone + skillQuizzes.length + skillSubs.length + skillSessions.length;

    if (evidenceCount === 0) {
      return {
        skill,
        score: null,
        evidenceCount: 0,
        status: 'not_started',
      };
    }

    const components: { value: number; weight: number }[] = [];
    if (skillTasks.length > 0) {
      components.push({ value: taskRatio * 100, weight: 0.35 });
    }
    if (quizAvg !== null) {
      components.push({ value: quizAvg, weight: 0.35 });
    }
    if (codingAvg !== null) {
      components.push({ value: codingAvg, weight: 0.3 });
    }
    if (components.length === 0 && skillSessions.length > 0) {
      const hours = skillSessions.reduce((a, b) => a + b.actualMinutes, 0) / 60;
      components.push({ value: Math.min(40, Math.round(hours * 10)), weight: 1 });
    }

    const totalWeight = components.reduce((a, c) => a + c.weight, 0);
    const weightedScore = Math.round(
      components.reduce((a, c) => a + c.value * (c.weight / totalWeight), 0)
    );

    const status =
      weightedScore >= 75 ? 'strong' : weightedScore >= 45 ? 'developing' : 'needs_focus';

    return {
      skill,
      score: weightedScore,
      evidenceCount,
      status,
    };
  });
}

export function computeRoleReadiness(state: CareerPilotState): {
  dataAnalyst: number;
  biAnalyst: number;
  dataScientist: number;
  mlEngineer: number;
  appliedAiEngineer: number;
  stage1Percent: number;
  stage2Percent: number;
} {
  const stage1 = calculateRoadmapProgress(state.roadmapTasks, 1);
  const stage2 = calculateRoadmapProgress(state.roadmapTasks, 2);

  const daProjectsDone = state.projects.filter(
    (p) => p.category === 'data_analyst' && p.status === 'completed'
  ).length;
  const mlProjectsDone = state.projects.filter(
    (p) => p.category === 'machine_learning' && p.status === 'completed'
  ).length;
  const aiProjectsDone = state.projects.filter(
    (p) => p.category === 'generative_ai' && p.status === 'completed'
  ).length;

  const avgInterview =
    state.interviewSessions.length > 0
      ? state.interviewSessions.reduce((a, s) => a + s.overallScore, 0) /
        state.interviewSessions.length
      : 0;

  const avgQuiz =
    state.quizAttempts.length > 0
      ? state.quizAttempts.reduce((a, q) => a + q.accuracyPercent, 0) / state.quizAttempts.length
      : 0;

  const codingPassRate =
    state.codingSubmissions.length > 0
      ? (state.codingSubmissions.filter((c) => c.passed).length / state.codingSubmissions.length) *
        100
      : 0;

  const daTasksPct = stage1.percent;
  const dataAnalyst = Math.min(
    100,
    Math.round(
      daTasksPct * 0.4 +
        (daProjectsDone / 3) * 100 * 0.25 +
        avgQuiz * 0.15 +
        codingPassRate * 0.1 +
        avgInterview * 0.1
    )
  );

  const biTasks = state.roadmapTasks.filter((t) =>
    ['power bi', 'excel', 'business analytics'].includes(t.subject.toLowerCase())
  );
  const biPct =
    biTasks.length > 0
      ? (biTasks.filter((t) => t.status === 'completed').length / biTasks.length) * 100
      : 0;
  const biAnalyst = Math.min(
    100,
    Math.round(biPct * 0.5 + (daProjectsDone / 3) * 100 * 0.35 + avgInterview * 0.15)
  );

  const dataScientist = Math.min(
    100,
    Math.round(
      stage1.percent * 0.25 +
        stage2.percent * 0.35 +
        (mlProjectsDone / 3) * 100 * 0.25 +
        avgQuiz * 0.15
    )
  );

  const mlEngineer = Math.min(
    100,
    Math.round(
      stage2.percent * 0.55 +
        (mlProjectsDone / 3) * 100 * 0.25 +
        (aiProjectsDone / 3) * 100 * 0.1 +
        avgInterview * 0.1
    )
  );

  const appliedAiEngineer = Math.min(
    100,
    Math.round(
      stage2.percent * 0.45 +
        (aiProjectsDone / 3) * 100 * 0.35 +
        (mlProjectsDone / 3) * 100 * 0.1 +
        avgInterview * 0.1
    )
  );

  return {
    dataAnalyst,
    biAnalyst,
    dataScientist,
    mlEngineer,
    appliedAiEngineer,
    stage1Percent: stage1.percent,
    stage2Percent: stage2.percent,
  };
}

export function scheduleNextFlashcardReview(
  card: Flashcard,
  result: 'again' | 'hard' | 'good' | 'easy',
  todayIso: string
): Flashcard {
  // Configurable spaced repetition progression: 1, 3, 7, 14, 30 days
  const ladder = [1, 3, 7, 14, 30];
  let nextInterval = 1;
  let nextEase = card.easeFactor || 2.5;

  if (result === 'again') {
    nextInterval = 1;
    nextEase = Math.max(1.3, Number((nextEase - 0.2).toFixed(2)));
  } else if (result === 'hard') {
    const idx = ladder.findIndex((d) => d >= card.intervalDays);
    nextInterval = ladder[Math.max(0, idx === -1 ? 0 : idx)];
    nextEase = Math.max(1.3, Number((nextEase - 0.05).toFixed(2)));
  } else if (result === 'good') {
    const idx = ladder.findIndex((d) => d > card.intervalDays);
    nextInterval = idx === -1 ? Math.min(90, Math.round(card.intervalDays * nextEase)) : ladder[idx];
  } else {
    const idx = ladder.findIndex((d) => d > card.intervalDays);
    const boosted = idx === -1 ? card.intervalDays * nextEase : ladder[Math.min(ladder.length - 1, idx + 1)];
    nextInterval = Math.min(120, Math.round(boosted));
    nextEase = Number((nextEase + 0.15).toFixed(2));
  }

  const dt = new Date(`${todayIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + nextInterval);

  return {
    ...card,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    reviewCount: card.reviewCount + 1,
    lastResult: result,
    nextReviewDate: dt.toISOString().slice(0, 10),
  };
}

export function analyzeSpeechTranscript(
  transcript: string,
  durationSeconds: number
): {
  wordCount: number;
  wordsPerMinute: number;
  fillerWords: Record<string, number>;
  totalFillers: number;
  paceNote: string;
} {
  const cleaned = transcript.toLowerCase().replace(/[^a-z0-9\s']/g, ' ');
  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const minutes = Math.max(durationSeconds / 60, 1 / 6);
  const wordsPerMinute = Math.round(wordCount / minutes);

  const fillerPatterns = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'you know'];
  const fillerWords: Record<string, number> = {};
  let totalFillers = 0;

  for (const filler of fillerPatterns) {
    const regex = new RegExp(`\\b${filler}\\b`, 'g');
    const matches = cleaned.match(regex);
    if (matches && matches.length > 0) {
      fillerWords[filler] = matches.length;
      totalFillers += matches.length;
    }
  }

  let paceNote = 'Clear, balanced speaking pace (ideal range: 120–160 WPM).';
  if (wordCount === 0) {
    paceNote = 'No spoken words detected yet.';
  } else if (wordsPerMinute < 105) {
    paceNote = 'Slightly slow pace — try tightening transitions between points.';
  } else if (wordsPerMinute > 175) {
    paceNote = 'Fast pace — brief pauses after key metrics improve clarity.';
  }

  return {
    wordCount,
    wordsPerMinute,
    fillerWords,
    totalFillers,
    paceNote,
  };
}

export function generateDynamicRecommendation(state: CareerPilotState): {
  headline: string;
  body: string;
  targetSection: 'roadmap' | 'learning' | 'coding' | 'projects' | 'interviews' | 'planner';
  ctaLabel: string;
} {
  const skills = computeSkillProficiency(state);
  const weakSkill = skills
    .filter((s) => s.score !== null && s.score < 60)
    .sort((a, b) => (a.score ?? 100) - (b.score ?? 100))[0];

  if (weakSkill) {
    return {
      headline: `Focus on ${weakSkill.skill} (${weakSkill.score}/100)`,
      body: `Based on your recorded quizzes, tasks, and submissions, ${weakSkill.skill} is currently your lowest-scoring active skill. Spend 45 minutes completing targeted active recall and practice today.`,
      targetSection: 'learning',
      ctaLabel: 'Open Learning Hub',
    };
  }

  const nextTask = state.roadmapTasks.find((t) => t.stage === 1 && t.status !== 'completed');
  if (nextTask && state.studySessions.length === 0) {
    return {
      headline: `Start Stage 1 with ${nextTask.subject}`,
      body: `Your first priority task is "${nextTask.title}" (${nextTask.durationMinutes} min). Start a focused study session to begin tracking your real learning hours and streak.`,
      targetSection: 'planner',
      ctaLabel: 'Open Daily Planner',
    };
  }

  const inProgressProject = state.projects.find((p) => p.status === 'in_progress');
  if (inProgressProject) {
    const remaining = inProgressProject.milestones.filter((m) => !m.completed).length;
    return {
      headline: `Continue ${inProgressProject.title}`,
      body: `You have ${remaining} milestone${remaining === 1 ? '' : 's'} remaining on this portfolio project. Finishing end-to-end projects significantly strengthens interview readiness.`,
      targetSection: 'projects',
      ctaLabel: 'Open Project Lab',
    };
  }

  if (nextTask) {
    return {
      headline: `Next up: ${nextTask.title}`,
      body: `Staying consistent on ${nextTask.phaseTitle} keeps your Data Analyst placement sprint on track for ${state.profile.targetFirstJobWindow}.`,
      targetSection: 'roadmap',
      ctaLabel: 'View Roadmap',
    };
  }

  return {
    headline: 'Test your readiness in Interview Arena',
    body: 'Run a structured mock interview round or SQL coding assessment to surface any hidden gaps before real placement rounds.',
    targetSection: 'interviews',
    ctaLabel: 'Start Mock Interview',
  };
}
