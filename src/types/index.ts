export type NavSection =
  | 'dashboard'
  | 'roadmap'
  | 'planner'
  | 'mentor'
  | 'learning'
  | 'interviews'
  | 'coding'
  | 'projects'
  | 'jobs'
  | 'analytics'
  | 'notes'
  | 'settings';

export type CareerStatus = 'student' | 'employed' | 'job_searching';
export type ThemeMode = 'light' | 'dark';
export type Priority = 'high' | 'medium' | 'low';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface UserProfile {
  name: string;
  email: string;
  education: string;
  currentStatus: CareerStatus;
  currentRole: string;
  targetRole: string;
  longTermRole: string;
  programmingLevel: string;
  bestLanguage: string;
  sqlLevel: string;
  prepStartDate: string; // YYYY-MM-DD (2027-03-01)
  joiningDate: string; // YYYY-MM-DD (dynamic anchor for Stage 2!)
  targetFirstJobWindow: string;
  salaryTargetLpa: number;
  currentCtcLpa: number;
  variableSalaryLpa: number;
  preEmploymentHours: number;
  postEmploymentHours: number;
  preferredLocations: string[];
  applicationTarget: number;
  theme: ThemeMode;
  preferredModel: string;
  remindersEnabled: boolean;
  privacySaveTranscripts: boolean;
  privacyVoiceFeedback: boolean;
}

export interface RoadmapTask {
  id: string;
  stage: 1 | 2;
  phaseId: string;
  phaseTitle: string;
  monthOffsetStart: number; // 0 = start date month
  monthOffsetEnd: number;
  title: string;
  subject: string;
  description: string;
  durationMinutes: number;
  priority: Priority;
  difficulty: Difficulty;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  milestoneName?: string;
  proofNote?: string;
  proofUrl?: string;
  completedAt?: string;
}

export interface StudySession {
  id: string;
  subject: string;
  taskTitle: string;
  mode: 'pomodoro' | 'custom' | 'stopwatch';
  plannedMinutes: number;
  actualMinutes: number;
  notes: string;
  date: string; // YYYY-MM-DD
  completedAt: string;
}

export type MentorMode =
  | 'teacher'
  | 'practice'
  | 'doubt_solver'
  | 'career_mentor'
  | 'accountability'
  | 'revision'
  | 'interview_coach';

export interface MentorMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: MentorMode;
  content: string;
  createdAt: string;
}

export type MemoryCategory =
  | 'known_topic'
  | 'weak_topic'
  | 'repeated_mistake'
  | 'preference'
  | 'recent_study'
  | 'goal';

export interface MentorMemoryItem {
  id: string;
  category: MemoryCategory;
  subject: string;
  content: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
  difficulty: Difficulty;
  intervalDays: number;
  easeFactor: number;
  reviewCount: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastResult?: 'again' | 'hard' | 'good' | 'easy';
  sourceType: 'curated' | 'ai' | 'user';
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
  difficulty: Difficulty;
}

export interface QuizAttempt {
  id: string;
  subject: string;
  topic: string;
  totalQuestions: number;
  correctCount: number;
  accuracyPercent: number;
  timeSeconds: number;
  createdAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectItem {
  id: string;
  category: 'data_analyst' | 'machine_learning' | 'generative_ai';
  title: string;
  problemStatement: string;
  businessObjective: string;
  difficulty: Difficulty;
  skills: string[];
  techStack: string[];
  datasetNote: string;
  status: 'not_started' | 'in_progress' | 'completed';
  githubUrl: string;
  demoUrl: string;
  milestones: ProjectMilestone[];
  documentationChecks: {
    readme: boolean;
    architecture: boolean;
    screenshots: boolean;
    insights: boolean;
  };
  notes: string;
}

export type ApplicationStatus =
  | 'saved'
  | 'to_apply'
  | 'applied'
  | 'assessment'
  | 'interview_scheduled'
  | 'technical_round'
  | 'hr_round'
  | 'offer_received'
  | 'rejected'
  | 'withdrawn';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  jobUrl: string;
  dateApplied: string;
  resumeVersion: string;
  status: ApplicationStatus;
  recruiterContact: string;
  referralDetails: string;
  interviewDate: string;
  salaryRange: string;
  followUpDate: string;
  notes: string;
}

export type NoteSourceKind = 'personal' | 'uploaded' | 'ai_generated';

export interface NoteItem {
  id: string;
  title: string;
  subject: string;
  sourceKind: NoteSourceKind;
  content: string;
  codeSnippet?: string;
  resourceUrl?: string;
  sourceFileName?: string;
  tags: string[];
  updatedAt: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  language: 'sql' | 'python' | 'javascript' | 'java';
  difficulty: Difficulty;
  topic: string;
  companyStyle: string;
  description: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  starterCode: string;
  hints: string[];
  schemaHint?: string;
  expectedSqlRows?: Record<string, string | number | null>[];
  hiddenTestSummary: string;
}

export interface CodingSubmission {
  id: string;
  problemId: string;
  problemTitle: string;
  language: string;
  code: string;
  passed: boolean;
  score: number;
  feedback: string;
  timeComplexity: string;
  spaceComplexity: string;
  createdAt: string;
}

export type InterviewType =
  | 'coding'
  | 'sql'
  | 'python'
  | 'data_analyst'
  | 'power_bi'
  | 'machine_learning'
  | 'ai_ml_engineer'
  | 'hr'
  | 'behavioural'
  | 'project_deep_dive'
  | 'full_placement'
  | 'face_to_face';

export type InterviewPersonality =
  | 'friendly'
  | 'corporate'
  | 'strict_technical'
  | 'senior_engineer'
  | 'hr_recruiter';

export interface InterviewRoundResult {
  roundNumber: number;
  roundName: string;
  agentName: string;
  score: number | null;
  summary: string;
}

export interface InterviewTranscriptTurn {
  role: 'interviewer' | 'candidate';
  agent: string;
  roundName: string;
  content: string;
  timestamp: string;
}

export interface InterviewSessionRecord {
  id: string;
  type: InterviewType;
  targetRole: string;
  difficulty: Difficulty;
  companyStyle: string;
  personality: InterviewPersonality;
  overallScore: number;
  rubricScores: {
    technical: number;
    problemSolving: number;
    sql: number;
    python: number;
    communication: number;
    projectExplanation: number;
  };
  evaluationConfidence: 'sufficient' | 'limited' | 'insufficient';
  rounds: InterviewRoundResult[];
  strengths: string[];
  gaps: string[];
  recommendedActions: string[];
  transcript: InterviewTranscriptTurn[];
  createdAt: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  kind: 'study' | 'milestone' | 'revision' | 'interview' | 'follow_up';
  dueDate: string;
  enabled: boolean;
  completed: boolean;
}

export interface SkillReadinessItem {
  skill: string;
  score: number | null; // null = not assessed yet
  evidenceCount: number;
  status: 'strong' | 'developing' | 'needs_focus' | 'not_started';
}

export interface CareerPilotState {
  profile: UserProfile;
  roadmapTasks: RoadmapTask[];
  studySessions: StudySession[];
  mentorMessages: MentorMessage[];
  mentorMemory: MentorMemoryItem[];
  flashcards: Flashcard[];
  quizAttempts: QuizAttempt[];
  projects: ProjectItem[];
  jobApplications: JobApplication[];
  notes: NoteItem[];
  codingSubmissions: CodingSubmission[];
  interviewSessions: InterviewSessionRecord[];
  reminders: ReminderItem[];
  lastDailyCheckIn?: {
    date: string;
    type: 'morning' | 'evening';
    summary: string;
  };
}
