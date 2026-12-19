import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Mic, MicOff, PhoneOff, Send, Trash2, Volume2, VolumeX } from 'lucide-react';
import { FULL_INTERVIEW_ROUNDS } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type {
  Difficulty,
  InterviewPersonality,
  InterviewSessionRecord,
  InterviewTranscriptTurn,
  InterviewType,
} from '../../types';
import { analyzeSpeechTranscript } from '../../utils/career';

const INTERVIEW_TYPES: Array<{ id: InterviewType; label: string }> = [
  { id: 'full_placement', label: 'Full 8-Round Placement Simulation' },
  { id: 'face_to_face', label: 'Face-to-Face AI Interview' },
  { id: 'data_analyst', label: 'Data Analyst Interview' },
  { id: 'sql', label: 'SQL Interview' },
  { id: 'python', label: 'Python Technical Interview' },
  { id: 'power_bi', label: 'Power BI & DAX Interview' },
  { id: 'coding', label: 'Coding Interview' },
  { id: 'machine_learning', label: 'Machine Learning Interview' },
  { id: 'ai_ml_engineer', label: 'AI / ML Engineer Interview' },
  { id: 'project_deep_dive', label: 'Project Deep-Dive' },
  { id: 'behavioural', label: 'Behavioural Interview' },
  { id: 'hr', label: 'HR Interview' },
];

export function InterviewArenaView() {
  const { state, addInterviewSession, deleteInterviewSession, notify } = useApp();
  const [phase, setPhase] = useState<'lobby' | 'active' | 'report'>('lobby');

  // Lobby config
  const [targetRole, setTargetRole] = useState('Junior Data Analyst');
  const [difficulty, setDifficulty] = useState<Difficulty>('intermediate');
  const [companyStyle, setCompanyStyle] = useState('Product Analytics');
  const [interviewType, setInterviewType] = useState<InterviewType>('data_analyst');
  const [personality, setPersonality] = useState<InterviewPersonality>('corporate');
  const [jobDescription, setJobDescription] = useState('');

  // Active session state
  const [roundIdx, setRoundIdx] = useState(0);
  const [transcript, setTranscript] = useState<InterviewTranscriptTurn[]>([]);
  const [answerDraft, setAnswerDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeAgent, setActiveAgent] = useState('Interview Director');
  const [sessionStartMs, setSessionStartMs] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Media controls (strictly opt-in, off by default!)
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [ttsOn, setTtsOn] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Report state
  const [activeReport, setActiveReport] = useState<InterviewSessionRecord | null>(null);

  useEffect(() => {
    if (phase !== 'active') return;
    const id = setInterval(() => {
      setElapsedSec(Math.round((Date.now() - sessionStartMs) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [phase, sessionStartMs]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const currentRoundName =
    interviewType === 'full_placement'
      ? FULL_INTERVIEW_ROUNDS[roundIdx]?.roundName || 'Final Discussion'
      : INTERVIEW_TYPES.find((t) => t.id === interviewType)?.label || 'Technical Interview';

  const speakText = (text: string) => {
    if (!ttsOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const toggleCamera = async () => {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
    } catch {
      notify('Camera permission denied or unavailable. Text interview mode remains active.', 'info');
    }
  };

  const toggleMic = () => {
    if (micOn) {
      recognitionRef.current?.stop();
      setMicOn(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      notify('Voice dictation is not supported in this browser. Type your response below.', 'info');
      return;
    }
    try {
      const rec = new SpeechRec() as {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-IN';
      rec.onresult = (ev) => {
        let combined = '';
        for (let i = 0; i < ev.results.length; i++) {
          combined += ev.results[i][0].transcript + ' ';
        }
        setAnswerDraft(combined.trim());
      };
      rec.onerror = () => setMicOn(false);
      rec.onend = () => setMicOn(false);
      rec.start();
      recognitionRef.current = rec;
      setMicOn(true);
    } catch {
      notify('Microphone unavailable. Text interview mode remains ready.', 'info');
    }
  };

  const fetchNextTurn = async (
    history: InterviewTranscriptTurn[],
    candidateMsg?: string,
    roundLabel = currentRoundName
  ) => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/ai/interview/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interviewType,
          targetRole,
          difficulty,
          companyStyle,
          personality,
          currentRound: roundLabel,
          jobDescription: jobDescription.trim() || undefined,
          transcript: history.map((t) => ({ role: t.role, agent: t.agent, content: t.content })),
          candidateMessage: candidateMsg,
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not reach interviewer agent.');

      setActiveAgent(data.agent);
      const nextTurn: InterviewTranscriptTurn = {
        role: 'interviewer',
        agent: data.agent,
        roundName: roundLabel,
        content: data.question,
        timestamp: new Date().toISOString(),
      };
      setTranscript((prev) => [...prev, nextTurn]);
      speakText(data.question);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Interviewer agent failed.');
    } finally {
      setLoading(false);
    }
  };

  const startInterview = async () => {
    setPhase('active');
    setRoundIdx(0);
    setTranscript([]);
    setSessionStartMs(Date.now());
    setElapsedSec(0);
    await fetchNextTurn([], undefined, currentRoundName);
  };

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = answerDraft.trim();
    if (!clean || loading) return;
    if (micOn) toggleMic();
    setAnswerDraft('');
    const candidateTurn: InterviewTranscriptTurn = {
      role: 'candidate',
      agent: state.profile.name,
      roundName: currentRoundName,
      content: clean,
      timestamp: new Date().toISOString(),
    };
    const updated = [...transcript, candidateTurn];
    setTranscript(updated);
    await fetchNextTurn(updated, clean, currentRoundName);
  };

  const advanceRound = async () => {
    if (roundIdx + 1 >= FULL_INTERVIEW_ROUNDS.length) {
      await finishAndEvaluate();
      return;
    }
    const nextIdx = roundIdx + 1;
    setRoundIdx(nextIdx);
    await fetchNextTurn(transcript, undefined, FULL_INTERVIEW_ROUNDS[nextIdx].roundName);
  };

  const finishAndEvaluate = async () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
    recognitionRef.current?.stop();
    setMicOn(false);
    window.speechSynthesis?.cancel();

    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/ai/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole,
          interviewType,
          difficulty,
          transcript: transcript.map((t) => ({
            role: t.role,
            agent: t.agent,
            roundName: t.roundName,
            content: t.content,
          })),
          model: state.profile.preferredModel,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Evaluation failed.');
      const ev = data.evaluation;
      const record: InterviewSessionRecord = {
        id: `iv-${Date.now()}`,
        type: interviewType,
        targetRole,
        difficulty,
        companyStyle,
        personality,
        overallScore: Number(ev.overallScore) || 0,
        rubricScores: ev.rubricScores,
        evaluationConfidence: ev.evaluationConfidence || 'limited',
        rounds: [
          {
            roundNumber: roundIdx + 1,
            roundName: currentRoundName,
            agentName: activeAgent,
            score: Number(ev.overallScore) || 0,
            summary: ev.gaps?.[0] || 'Completed practice round.',
          },
        ],
        strengths: ev.strengths || [],
        gaps: ev.gaps || [],
        recommendedActions: ev.recommendedActions || [],
        transcript: state.profile.privacySaveTranscripts ? transcript : [],
        createdAt: new Date().toISOString(),
      };
      addInterviewSession(record);
      setActiveReport(record);
      setPhase('report');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate interview.');
    } finally {
      setLoading(false);
    }
  };

  const candidateTranscriptJoined = transcript
    .filter((t) => t.role === 'candidate')
    .map((t) => t.content)
    .join(' ');
  const speechStats = analyzeSpeechTranscript(candidateTranscriptJoined, Math.max(10, elapsedSec));

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Interview Arena
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Multi-agent technical, coding, HR, and opt-in face-to-face mock interviews · Practice feedback only
          </p>
        </div>
        {phase !== 'lobby' && (
          <button
            type="button"
            onClick={() => {
              streamRef.current?.getTracks().forEach((t) => t.stop());
              setCameraOn(false);
              setPhase('lobby');
            }}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            Back to Lobby
          </button>
        )}
      </div>

      {phase === 'lobby' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <section className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Configure Interview Session
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Interview Type
                </label>
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {INTERVIEW_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Target Job Role
                </label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="beginner">Beginner (Fresher)</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Interviewer Personality
                </label>
                <select
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value as InterviewPersonality)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="friendly">Friendly Interviewer</option>
                  <option value="corporate">Professional Corporate</option>
                  <option value="strict_technical">Strict Technical</option>
                  <option value="senior_engineer">Senior Engineer</option>
                  <option value="hr_recruiter">HR Recruiter</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Company Style
                </label>
                <input
                  type="text"
                  value={companyStyle}
                  onChange={(e) => setCompanyStyle(e.target.value)}
                  placeholder="e.g., Product Analytics, Consulting, FinTech, E-commerce"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Optional Job Description (tailors questions directly to this JD)
                </label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste a real Noida/Gurugram/Delhi Data Analyst job description to customize the interview..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Camera and mic are off by default. Text-only mode always works without permissions.
              </p>
              <button
                type="button"
                onClick={startInterview}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Start Interview Simulation
              </button>
            </div>
          </section>

          {/* Past Reports & 8-Round Overview */}
          <div className="space-y-5">
            <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Previous Practice Reports
              </h3>
              {state.interviewSessions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No completed mock interviews yet. Finish a session to store rubric scores and track improvement over time.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.interviewSessions.slice(0, 6).map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReport(s);
                          setPhase('report');
                        }}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate hover:text-blue-600">
                          {s.targetRole}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {s.overallScore}/100 · {s.createdAt.slice(0, 10)}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete interview report"
                        onClick={() => deleteInterviewSession(s.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Full 8-Round Format
              </h3>
              <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {FULL_INTERVIEW_ROUNDS.map((r) => (
                  <li key={r.roundNumber} className="flex justify-between gap-2">
                    <span className="truncate">
                      {r.roundNumber}. {r.roundName}
                    </span>
                    <span className="tabular-nums shrink-0">{r.durationMin}m</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      )}

      {phase === 'active' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Main Video / Avatar Room */}
          <div className="xl:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900">
                <img
                  src="/src/assets/images/avatar_interviewer_1797702054246.jpg"
                  alt="AI Interviewer"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                  <div className="text-xs font-semibold">{activeAgent}</div>
                  <div className="text-[11px] text-slate-200 capitalize">
                    {personality.replace('_', ' ')} style
                  </div>
                </div>
              </div>

              <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
                />
                {!cameraOn && (
                  <div className="text-center p-4">
                    <CameraOff className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Camera off (opt-in preview)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Video is never recorded or stored.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Media Controls */}
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                {currentRoundName} · {formatTimer(elapsedSec)}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    micOn
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  {micOn ? 'Listening' : 'Mic'}
                </button>
                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    cameraOn
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {cameraOn ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (ttsOn) window.speechSynthesis?.cancel();
                    setTtsOn((v) => !v);
                  }}
                  aria-label="Toggle spoken interviewer voice"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {ttsOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                {interviewType === 'full_placement' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={advanceRound}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                  >
                    Next Round
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={finishAndEvaluate}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  End &amp; Evaluate
                </button>
              </div>
            </div>

            {state.profile.privacyVoiceFeedback && candidateTranscriptJoined.length > 0 && (
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span><strong>Delivery metrics (transcript only):</strong></span>
                <span>{speechStats.wordsPerMinute} WPM</span>
                <span>Filler words: {speechStats.totalFillers}</span>
                <span className="text-slate-500">{speechStats.paceNote}</span>
              </div>
            )}
          </div>

          {/* Side Panel Transcript & Answer Input */}
          <section className="xl:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[500px]">
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
              Live Interview Transcript
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {transcript.map((turn, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg p-3 text-sm leading-relaxed ${
                    turn.role === 'candidate'
                      ? 'bg-blue-600 text-white ml-6'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 mr-4'
                  }`}
                >
                  <div className="text-[11px] opacity-75 mb-1">
                    {turn.agent} · {turn.roundName}
                  </div>
                  {turn.content}
                </div>
              ))}
              {loading && (
                <div className="text-xs text-slate-500">Interviewer is thinking...</div>
              )}
              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}
            </div>
            <form
              onSubmit={submitAnswer}
              className="p-3 border-t border-slate-200/80 dark:border-slate-800 flex gap-2"
            >
              <input
                type="text"
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Speak via Mic or type your answer..."
                aria-label="Interview answer"
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={loading || !answerDraft.trim()}
                aria-label="Submit interview answer"
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        </div>
      )}

      {phase === 'report' && activeReport && (
        <section className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Practice Interview Evaluation — {activeReport.targetRole}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Practice coaching feedback only (not an objective hiring decision) · Evidence confidence: {activeReport.evaluationConfidence}
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {activeReport.overallScore}/100
              </div>
              <div className="text-xs text-slate-500">Overall practice score</div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(activeReport.rubricScores).map(([key, val]) => (
              <div
                key={key}
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                  {key.replace(/([A-Z])/g, ' $1')}
                </div>
                <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
            <div>
              <h3 className="font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                Strengths Observed
              </h3>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 text-xs">
                {activeReport.strengths.length ? activeReport.strengths.map((s, i) => <li key={i}>{s}</li>) : <li>Not enough evidence recorded yet.</li>}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-amber-700 dark:text-amber-400 mb-2">
                Gaps Identified
              </h3>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 text-xs">
                {activeReport.gaps.length ? activeReport.gaps.map((g, i) => <li key={i}>{g}</li>) : <li>None flagged.</li>}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-blue-700 dark:text-blue-400 mb-2">
                Recommended Next Actions
              </h3>
              <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 text-xs">
                {activeReport.recommendedActions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
