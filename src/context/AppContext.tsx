import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { INITIAL_STATE } from '../data/seed';
import type {
  CareerPilotState,
  CodingSubmission,
  Flashcard,
  InterviewSessionRecord,
  JobApplication,
  MentorMemoryItem,
  MentorMessage,
  NavSection,
  NoteItem,
  ProjectItem,
  QuizAttempt,
  ReminderItem,
  RoadmapTask,
  StudySession,
  UserProfile,
} from '../types';
import {
  auth,
  deleteRecordFromCloud,
  loadAllRecordsFromCloud,
  loadProfileFromCloud,
  saveProfileToCloud,
  saveRecordToCloud,
  signInWithGoogle,
  signOutUser,
  syncSnapshotToCloud,
  testFirestoreConnection,
} from '../lib/firebase';
import { recalculateRoadmapDates } from '../utils/career';

const STORAGE_KEY = 'careerpilot_ai_state_v1';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  state: CareerPilotState;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  user: User | null;
  authReady: boolean;
  cloudSyncing: boolean;
  aiConfigured: boolean;
  judge0Configured: boolean;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  handleSignIn: () => Promise<void>;
  handleSignOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => void;
  toggleTheme: () => void;
  addTask: (task: Omit<RoadmapTask, 'id'>) => void;
  updateTask: (id: string, patch: Partial<RoadmapTask>) => void;
  deleteTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;
  logStudySession: (session: Omit<StudySession, 'id'>) => void;
  addMentorMessage: (msg: Omit<MentorMessage, 'id'>) => void;
  addMemory: (item: Omit<MentorMemoryItem, 'id'>) => void;
  updateMemory: (id: string, content: string) => void;
  deleteMemory: (id: string) => void;
  addFlashcards: (cards: Omit<Flashcard, 'id'>[]) => void;
  updateFlashcard: (id: string, updated: Flashcard) => void;
  deleteFlashcard: (id: string) => void;
  addQuizAttempt: (attempt: Omit<QuizAttempt, 'id'>) => void;
  updateProject: (id: string, patch: Partial<ProjectItem>) => void;
  addProject: (proj: Omit<ProjectItem, 'id'>) => void;
  addJob: (job: Omit<JobApplication, 'id'>) => void;
  updateJob: (id: string, patch: Partial<JobApplication>) => void;
  deleteJob: (id: string) => void;
  addNote: (note: Omit<NoteItem, 'id'>) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  addCodingSubmission: (sub: Omit<CodingSubmission, 'id'>) => void;
  addInterviewSession: (rec: Omit<InterviewSessionRecord, 'id'>) => void;
  deleteInterviewSession: (id: string) => void;
  addReminder: (rem: Omit<ReminderItem, 'id'>) => void;
  toggleReminder: (id: string, field: 'enabled' | 'completed') => void;
  deleteReminder: (id: string) => void;
  resetAllData: () => void;
  exportDataJson: () => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): CareerPilotState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<CareerPilotState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      profile: {
        ...INITIAL_STATE.profile,
        ...(parsed.profile || {}),
      },
      roadmapTasks: parsed.roadmapTasks?.length ? parsed.roadmapTasks : INITIAL_STATE.roadmapTasks,
      projects: parsed.projects?.length ? parsed.projects : INITIAL_STATE.projects,
      flashcards: parsed.flashcards?.length ? parsed.flashcards : INITIAL_STATE.flashcards,
      mentorMessages: parsed.mentorMessages?.length
        ? parsed.mentorMessages
        : INITIAL_STATE.mentorMessages,
      mentorMemory: parsed.mentorMemory?.length ? parsed.mentorMemory : INITIAL_STATE.mentorMemory,
      notes: parsed.notes?.length ? parsed.notes : INITIAL_STATE.notes,
      reminders: parsed.reminders?.length ? parsed.reminders : INITIAL_STATE.reminders,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CareerPilotState>(loadInitialState);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [judge0Configured, setJudge0Configured] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync HTML dark class cleanly with Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    if (state.profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.profile.theme]);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota full — ignore gracefully
    }
  }, [state]);

  // Check server health & AI capability on boot
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { aiConfigured?: boolean; judge0Configured?: boolean }) => {
        setAiConfigured(Boolean(d.aiConfigured));
        setJudge0Configured(Boolean(d.judge0Configured));
      })
      .catch(() => {
        setAiConfigured(false);
      });
  }, []);

  // Test Firestore connection once & listen to Auth state
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          setCloudSyncing(true);
          const [cloudProfile, cloudRecords] = await Promise.all([
            loadProfileFromCloud(currentUser.uid),
            loadAllRecordsFromCloud(currentUser.uid),
          ]);
          if (cloudProfile || cloudRecords) {
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                ...(cloudProfile || {}),
                email: currentUser.email || prev.profile.email,
              },
              ...(cloudRecords?.roadmapTasks?.length
                ? { roadmapTasks: cloudRecords.roadmapTasks }
                : {}),
              ...(cloudRecords?.projects?.length ? { projects: cloudRecords.projects } : {}),
              ...(cloudRecords?.jobApplications?.length
                ? { jobApplications: cloudRecords.jobApplications }
                : {}),
              ...(cloudRecords?.studySessions?.length
                ? { studySessions: cloudRecords.studySessions }
                : {}),
              ...(cloudRecords?.notes?.length ? { notes: cloudRecords.notes } : {}),
              ...(cloudRecords?.mentorMemory?.length
                ? { mentorMemory: cloudRecords.mentorMemory }
                : {}),
              ...(cloudRecords?.interviewSessions?.length
                ? { interviewSessions: cloudRecords.interviewSessions }
                : {}),
              ...(cloudRecords?.quizAttempts?.length
                ? { quizAttempts: cloudRecords.quizAttempts }
                : {}),
              ...(cloudRecords?.codingSubmissions?.length
                ? { codingSubmissions: cloudRecords.codingSubmissions }
                : {}),
            }));
          } else {
            // Seed current workspace to cloud for first-time Google sign-in
            await saveProfileToCloud(currentUser.uid, {
              ...state.profile,
              email: currentUser.email || state.profile.email,
            });
          }
        } catch {
          notify('Signed in, but could not sync cloud records right now.', 'error');
        } finally {
          setCloudSyncing(false);
        }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignIn = useCallback(async () => {
    try {
      const signedIn = await signInWithGoogle();
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, email: signedIn.email || prev.profile.email },
      }));
      notify(`Signed in as ${signedIn.displayName || signedIn.email}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled or failed.', 'error');
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      notify('Signed out. Local workspace remains available.', 'info');
    } catch {
      notify('Could not sign out.', 'error');
    }
  }, [notify]);

  const syncNow = useCallback(async () => {
    if (!user) {
      notify('Sign in with Google to sync to the cloud.', 'info');
      return;
    }
    try {
      setCloudSyncing(true);
      await syncSnapshotToCloud(user.uid, state);
      notify('Workspace synced to cloud database.', 'success');
    } catch {
      notify('Cloud sync failed. Check permissions or network.', 'error');
    } finally {
      setCloudSyncing(false);
    }
  }, [user, state, notify]);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => {
        const nextProfile = { ...prev.profile, ...patch };
        const shouldShift =
          (patch.joiningDate && patch.joiningDate !== prev.profile.joiningDate) ||
          (patch.prepStartDate && patch.prepStartDate !== prev.profile.prepStartDate);
        const roadmapTasks = shouldShift
          ? recalculateRoadmapDates(
              prev.roadmapTasks,
              nextProfile.prepStartDate,
              nextProfile.joiningDate
            )
          : prev.roadmapTasks;
        if (user) {
          saveProfileToCloud(user.uid, nextProfile).catch(() => {});
        }
        return { ...prev, profile: nextProfile, roadmapTasks };
      });
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    updateProfile({ theme: state.profile.theme === 'light' ? 'dark' : 'light' });
  }, [state.profile.theme, updateProfile]);

  const addTask = useCallback(
    (task: Omit<RoadmapTask, 'id'>) => {
      const created: RoadmapTask = { ...task, id: `task-${Date.now()}` };
      setState((prev) => ({ ...prev, roadmapTasks: [created, ...prev.roadmapTasks] }));
      if (user) {
        saveRecordToCloud(
          user.uid,
          'roadmap_task',
          created.id,
          created.title,
          { ...created },
          created.status
        ).catch(() => {});
      }
      notify('Task added to roadmap.', 'success');
    },
    [user, notify]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<RoadmapTask>) => {
      setState((prev) => {
        const roadmapTasks = prev.roadmapTasks.map((t) => {
          if (t.id !== id) return t;
          const updated = { ...t, ...patch };
          if (user) {
            saveRecordToCloud(
              user.uid,
              'roadmap_task',
              updated.id,
              updated.title,
              { ...updated },
              updated.status
            ).catch(() => {});
          }
          return updated;
        });
        return { ...prev, roadmapTasks };
      });
    },
    [user]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        roadmapTasks: prev.roadmapTasks.filter((t) => t.id !== id),
      }));
      if (user) deleteRecordFromCloud(user.uid, 'roadmap_task', id).catch(() => {});
      notify('Task removed.', 'info');
    },
    [user, notify]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      setState((prev) => {
        const roadmapTasks = prev.roadmapTasks.map((t) => {
          if (t.id !== id) return t;
          const isDone = t.status === 'completed';
          const updated: RoadmapTask = {
            ...t,
            status: isDone ? 'pending' : 'completed',
            completedAt: isDone ? undefined : new Date().toISOString(),
          };
          if (user) {
            saveRecordToCloud(
              user.uid,
              'roadmap_task',
              updated.id,
              updated.title,
              { ...updated },
              updated.status
            ).catch(() => {});
          }
          return updated;
        });
        return { ...prev, roadmapTasks };
      });
    },
    [user]
  );

  const logStudySession = useCallback(
    (session: Omit<StudySession, 'id'>) => {
      const created: StudySession = { ...session, id: `sess-${Date.now()}` };
      setState((prev) => ({ ...prev, studySessions: [created, ...prev.studySessions] }));
      if (user) {
        saveRecordToCloud(
          user.uid,
          'study_session',
          created.id,
          `${created.subject}: ${created.taskTitle}`,
          { ...created }
        ).catch(() => {});
      }
      notify(`Logged ${created.actualMinutes} min study session.`, 'success');
    },
    [user, notify]
  );

  const addMentorMessage = useCallback((msg: Omit<MentorMessage, 'id'>) => {
    const created: MentorMessage = { ...msg, id: `mm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` };
    setState((prev) => ({ ...prev, mentorMessages: [...prev.mentorMessages.slice(-49), created] }));
  }, []);

  const addMemory = useCallback(
    (item: Omit<MentorMemoryItem, 'id'>) => {
      const created: MentorMemoryItem = { ...item, id: `mem-${Date.now()}` };
      setState((prev) => ({ ...prev, mentorMemory: [created, ...prev.mentorMemory] }));
      if (user) {
        saveRecordToCloud(user.uid, 'mentor_memory', created.id, created.subject, { ...created }).catch(() => {});
      }
    },
    [user]
  );

  const updateMemory = useCallback(
    (id: string, content: string) => {
      setState((prev) => ({
        ...prev,
        mentorMemory: prev.mentorMemory.map((m) =>
          m.id === id ? { ...m, content, updatedAt: new Date().toISOString().slice(0, 10) } : m
        ),
      }));
    },
    []
  );

  const deleteMemory = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        mentorMemory: prev.mentorMemory.filter((m) => m.id !== id),
      }));
      if (user) deleteRecordFromCloud(user.uid, 'mentor_memory', id).catch(() => {});
    },
    [user]
  );

  const addFlashcards = useCallback((cards: Omit<Flashcard, 'id'>[]) => {
    const withIds: Flashcard[] = cards.map((c, idx) => ({ ...c, id: `fc-${Date.now()}-${idx}` }));
    setState((prev) => ({ ...prev, flashcards: [...withIds, ...prev.flashcards] }));
  }, []);

  const updateFlashcard = useCallback((id: string, updated: Flashcard) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((f) => (f.id === id ? updated : f)),
    }));
  }, []);

  const deleteFlashcard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((f) => f.id !== id),
    }));
  }, []);

  const addQuizAttempt = useCallback(
    (attempt: Omit<QuizAttempt, 'id'>) => {
      const created: QuizAttempt = { ...attempt, id: `qa-${Date.now()}` };
      setState((prev) => ({ ...prev, quizAttempts: [created, ...prev.quizAttempts] }));
      if (user) {
        saveRecordToCloud(
          user.uid,
          'quiz_attempt',
          created.id,
          `${created.subject}: ${created.topic}`,
          { ...created }
        ).catch(() => {});
      }
    },
    [user]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectItem>) => {
      setState((prev) => {
        const projects = prev.projects.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, ...patch };
          if (user) {
            saveRecordToCloud(user.uid, 'project', updated.id, updated.title, { ...updated }, updated.status).catch(() => {});
          }
          return updated;
        });
        return { ...prev, projects };
      });
    },
    [user]
  );

  const addProject = useCallback(
    (proj: Omit<ProjectItem, 'id'>) => {
      const created: ProjectItem = { ...proj, id: `proj-${Date.now()}` };
      setState((prev) => ({ ...prev, projects: [created, ...prev.projects] }));
      if (user) {
        saveRecordToCloud(user.uid, 'project', created.id, created.title, { ...created }, created.status).catch(() => {});
      }
      notify('Project added to lab.', 'success');
    },
    [user, notify]
  );

  const addJob = useCallback(
    (job: Omit<JobApplication, 'id'>) => {
      const created: JobApplication = { ...job, id: `job-${Date.now()}` };
      setState((prev) => ({ ...prev, jobApplications: [created, ...prev.jobApplications] }));
      if (user) {
        saveRecordToCloud(
          user.uid,
          'job_application',
          created.id,
          `${created.role} at ${created.company}`,
          { ...created },
          created.status
        ).catch(() => {});
      }
      notify(`Added ${created.company} (${created.role}).`, 'success');
    },
    [user, notify]
  );

  const updateJob = useCallback(
    (id: string, patch: Partial<JobApplication>) => {
      setState((prev) => {
        const jobApplications = prev.jobApplications.map((j) => {
          if (j.id !== id) return j;
          const updated = { ...j, ...patch };
          if (user) {
            saveRecordToCloud(
              user.uid,
              'job_application',
              updated.id,
              `${updated.role} at ${updated.company}`,
              { ...updated },
              updated.status
            ).catch(() => {});
          }
          return updated;
        });
        return { ...prev, jobApplications };
      });
    },
    [user]
  );

  const deleteJob = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        jobApplications: prev.jobApplications.filter((j) => j.id !== id),
      }));
      if (user) deleteRecordFromCloud(user.uid, 'job_application', id).catch(() => {});
      notify('Application deleted.', 'info');
    },
    [user, notify]
  );

  const addNote = useCallback(
    (note: Omit<NoteItem, 'id'>) => {
      const created: NoteItem = { ...note, id: `note-${Date.now()}` };
      setState((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
      if (user) {
        saveRecordToCloud(user.uid, 'note', created.id, created.title, { ...created }).catch(() => {});
      }
      notify('Note saved to library.', 'success');
    },
    [user, notify]
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<NoteItem>) => {
      setState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      }));
    },
    []
  );

  const deleteNote = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
      if (user) deleteRecordFromCloud(user.uid, 'note', id).catch(() => {});
      notify('Note deleted.', 'info');
    },
    [user, notify]
  );

  const addCodingSubmission = useCallback(
    (sub: Omit<CodingSubmission, 'id'>) => {
      const created: CodingSubmission = { ...sub, id: `sub-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        codingSubmissions: [created, ...prev.codingSubmissions],
      }));
      if (user) {
        saveRecordToCloud(user.uid, 'coding_submission', created.id, created.problemTitle, {
          ...created,
        }).catch(() => {});
      }
    },
    [user]
  );

  const addInterviewSession = useCallback(
    (rec: Omit<InterviewSessionRecord, 'id'>) => {
      const created: InterviewSessionRecord = { ...rec, id: `iv-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        interviewSessions: [created, ...prev.interviewSessions],
      }));
      if (user) {
        saveRecordToCloud(
          user.uid,
          'interview_session',
          created.id,
          `${created.targetRole} (${created.type})`,
          { ...created }
        ).catch(() => {});
      }
      notify('Interview evaluation report saved.', 'success');
    },
    [user, notify]
  );

  const deleteInterviewSession = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        interviewSessions: prev.interviewSessions.filter((s) => s.id !== id),
      }));
      if (user) deleteRecordFromCloud(user.uid, 'interview_session', id).catch(() => {});
    },
    [user]
  );

  const addReminder = useCallback((rem: Omit<ReminderItem, 'id'>) => {
    const created: ReminderItem = { ...rem, id: `rem-${Date.now()}` };
    setState((prev) => ({ ...prev, reminders: [created, ...prev.reminders] }));
  }, []);

  const toggleReminder = useCallback((id: string, field: 'enabled' | 'completed') => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, [field]: !r[field] } : r)),
    }));
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== id) }));
  }, []);

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
    notify('Local workspace reset to initial CareerPilot AI blueprint.', 'info');
  }, [notify]);

  const exportDataJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  return (
    <AppContext.Provider
      value={{
        state,
        activeNav,
        setActiveNav,
        user,
        authReady,
        cloudSyncing,
        aiConfigured,
        judge0Configured,
        copilotOpen,
        setCopilotOpen,
        toasts,
        notify,
        dismissToast,
        handleSignIn,
        handleSignOut,
        syncNow,
        updateProfile,
        toggleTheme,
        addTask,
        updateTask,
        deleteTask,
        toggleTaskComplete,
        logStudySession,
        addMentorMessage,
        addMemory,
        updateMemory,
        deleteMemory,
        addFlashcards,
        updateFlashcard,
        deleteFlashcard,
        addQuizAttempt,
        updateProject,
        addProject,
        addJob,
        updateJob,
        deleteJob,
        addNote,
        updateNote,
        deleteNote,
        addCodingSubmission,
        addInterviewSession,
        deleteInterviewSession,
        addReminder,
        toggleReminder,
        deleteReminder,
        resetAllData,
        exportDataJson,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
