import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  getDoc,
  setDoc,
  collection,
  getDocs,
  deleteDoc,
  serverTimestamp,
  query,
  where,
  limit,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CareerPilotState, UserProfile } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore client is offline. Check firebase-applet-config.json.');
    }
  }
}

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

export async function saveProfileToCloud(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      name: profile.name.slice(0, 120) || 'Alok Yadav',
      email: profile.email.slice(0, 180),
      education: profile.education.slice(0, 200),
      currentStatus: profile.currentStatus,
      currentRole: profile.currentRole.slice(0, 120),
      targetRole: profile.targetRole.slice(0, 120),
      longTermRole: profile.longTermRole.slice(0, 120),
      programmingLevel: profile.programmingLevel.slice(0, 60),
      bestLanguage: profile.bestLanguage.slice(0, 60),
      sqlLevel: profile.sqlLevel.slice(0, 60),
      prepStartDate: profile.prepStartDate.slice(0, 32),
      joiningDate: profile.joiningDate.slice(0, 32),
      targetFirstJobWindow: profile.targetFirstJobWindow.slice(0, 60),
      salaryTargetLpa: Number(profile.salaryTargetLpa) || 20,
      currentCtcLpa: Number(profile.currentCtcLpa) || 0,
      preEmploymentHours: Number(profile.preEmploymentHours) || 8,
      postEmploymentHours: Number(profile.postEmploymentHours) || 3.5,
      preferredLocations: profile.preferredLocations.slice(0, 10),
      applicationTarget: Number(profile.applicationTarget) || 300,
      theme: profile.theme,
      preferredModel: profile.preferredModel.slice(0, 64),
      remindersEnabled: Boolean(profile.remindersEnabled),
      updatedAt: serverTimestamp(),
      ...(existingSnap.exists() ? { createdAt: existingSnap.data().createdAt } : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, existingPathOp(path), path);
  }
}

function existingPathOp(path: string): OperationType {
  return path.includes('/') ? OperationType.WRITE : OperationType.UPDATE;
}

export async function loadProfileFromCloud(uid: string): Promise<Partial<UserProfile> | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      name: d.name,
      email: d.email,
      education: d.education,
      currentStatus: d.currentStatus,
      currentRole: d.currentRole,
      targetRole: d.targetRole,
      longTermRole: d.longTermRole,
      programmingLevel: d.programmingLevel,
      bestLanguage: d.bestLanguage,
      sqlLevel: d.sqlLevel,
      prepStartDate: d.prepStartDate,
      joiningDate: d.joiningDate,
      targetFirstJobWindow: d.targetFirstJobWindow,
      salaryTargetLpa: d.salaryTargetLpa,
      currentCtcLpa: d.currentCtcLpa,
      preEmploymentHours: d.preEmploymentHours,
      postEmploymentHours: d.postEmploymentHours,
      preferredLocations: d.preferredLocations,
      applicationTarget: d.applicationTarget,
      theme: d.theme,
      preferredModel: d.preferredModel,
      remindersEnabled: d.remindersEnabled,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

type RecordKind =
  | 'roadmap_task'
  | 'study_session'
  | 'project'
  | 'job_application'
  | 'note'
  | 'flashcard'
  | 'quiz_attempt'
  | 'coding_submission'
  | 'interview_session'
  | 'mentor_message'
  | 'mentor_memory'
  | 'reminder';

export async function saveRecordToCloud(
  uid: string,
  kind: RecordKind,
  id: string,
  title: string,
  payload: Record<string, unknown>,
  status?: string
): Promise<void> {
  const safeId = sanitizeId(`${kind}_${id}`);
  const path = `users/${uid}/records/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'records', safeId);
    const snap = await getDoc(ref);
    await setDoc(ref, {
      ownerId: uid,
      kind,
      title: (title || kind).slice(0, 240),
      ...(status ? { status: status.slice(0, 48) } : {}),
      payload,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRecordFromCloud(uid: string, kind: RecordKind, id: string): Promise<void> {
  const safeId = sanitizeId(`${kind}_${id}`);
  const path = `users/${uid}/records/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'records', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadAllRecordsFromCloud(
  uid: string
): Promise<Partial<CareerPilotState> | null> {
  const path = `users/${uid}/records`;
  try {
    const q = query(
      collection(db, 'users', uid, 'records'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const result: Partial<CareerPilotState> = {
      roadmapTasks: [],
      studySessions: [],
      projects: [],
      jobApplications: [],
      notes: [],
      flashcards: [],
      quizAttempts: [],
      codingSubmissions: [],
      interviewSessions: [],
      mentorMessages: [],
      mentorMemory: [],
      reminders: [],
    };

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const payload = data.payload;
      switch (data.kind as RecordKind) {
        case 'roadmap_task':
          result.roadmapTasks!.push(payload);
          break;
        case 'study_session':
          result.studySessions!.push(payload);
          break;
        case 'project':
          result.projects!.push(payload);
          break;
        case 'job_application':
          result.jobApplications!.push(payload);
          break;
        case 'note':
          result.notes!.push(payload);
          break;
        case 'flashcard':
          result.flashcards!.push(payload);
          break;
        case 'quiz_attempt':
          result.quizAttempts!.push(payload);
          break;
        case 'coding_submission':
          result.codingSubmissions!.push(payload);
          break;
        case 'interview_session':
          result.interviewSessions!.push(payload);
          break;
        case 'mentor_message':
          result.mentorMessages!.push(payload);
          break;
        case 'mentor_memory':
          result.mentorMemory!.push(payload);
          break;
        case 'reminder':
          result.reminders!.push(payload);
          break;
      }
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncSnapshotToCloud(uid: string, state: CareerPilotState): Promise<void> {
  await saveProfileToCloud(uid, state.profile);
  const path = `users/${uid}/records`;
  try {
    // Batch up to 80 essential items cleanly within quota guidelines
    const items: Array<{ kind: RecordKind; id: string; title: string; status?: string; payload: object }> = [
      ...state.roadmapTasks.slice(0, 60).map((t) => ({
        kind: 'roadmap_task' as const,
        id: t.id,
        title: t.title,
        status: t.status,
        payload: { ...t },
      })),
      ...state.projects.slice(0, 12).map((p) => ({
        kind: 'project' as const,
        id: p.id,
        title: p.title,
        status: p.status,
        payload: { ...p },
      })),
      ...state.jobApplications.slice(0, 40).map((j) => ({
        kind: 'job_application' as const,
        id: j.id,
        title: `${j.role} at ${j.company}`,
        status: j.status,
        payload: { ...j },
      })),
      ...state.studySessions.slice(0, 30).map((s) => ({
        kind: 'study_session' as const,
        id: s.id,
        title: `${s.subject}: ${s.taskTitle}`,
        payload: { ...s },
      })),
      ...state.notes.slice(0, 30).map((n) => ({
        kind: 'note' as const,
        id: n.id,
        title: n.title,
        payload: { ...n },
      })),
      ...state.mentorMemory.slice(0, 25).map((m) => ({
        kind: 'mentor_memory' as const,
        id: m.id,
        title: `${m.subject}: ${m.content.slice(0, 40)}`,
        payload: { ...m },
      })),
      ...state.interviewSessions.slice(0, 15).map((iv) => ({
        kind: 'interview_session' as const,
        id: iv.id,
        title: `${iv.targetRole} (${iv.type})`,
        payload: { ...iv },
      })),
      ...state.quizAttempts.slice(0, 20).map((qa) => ({
        kind: 'quiz_attempt' as const,
        id: qa.id,
        title: `${qa.subject}: ${qa.topic}`,
        payload: { ...qa },
      })),
      ...state.codingSubmissions.slice(0, 20).map((cs) => ({
        kind: 'coding_submission' as const,
        id: cs.id,
        title: cs.problemTitle,
        payload: { ...cs },
      })),
    ];

    const chunks = [];
    for (let i = 0; i < items.length; i += 40) {
      chunks.push(items.slice(i, i + 40));
    }

    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const item of chunk) {
        const safeId = sanitizeId(`${item.kind}_${item.id}`);
        const ref = doc(db, 'users', uid, 'records', safeId);
        batch.set(ref, {
          ownerId: uid,
          kind: item.kind,
          title: item.title.slice(0, 240),
          ...(item.status ? { status: item.status.slice(0, 48) } : {}),
          payload: item.payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
