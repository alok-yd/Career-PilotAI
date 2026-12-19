import { z } from 'zod';
import { getAiClient, resolveModel, safeJsonParse } from './client.ts';

export const InterviewTurnSchema = z.object({
  interviewType: z.string().max(60),
  targetRole: z.string().max(120),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  companyStyle: z.string().max(100),
  personality: z.enum([
    'friendly',
    'corporate',
    'strict_technical',
    'senior_engineer',
    'hr_recruiter',
  ]),
  currentRound: z.string().max(120),
  jobDescription: z.string().max(5000).optional(),
  transcript: z
    .array(
      z.object({
        role: z.enum(['interviewer', 'candidate']),
        agent: z.string().max(60),
        content: z.string().max(3000),
      })
    )
    .max(24),
  candidateMessage: z.string().max(3000).optional(),
  model: z.string().optional(),
});

const PERSONALITY_PROMPTS = {
  friendly: 'Warm, supportive, and conversational while maintaining real technical standards.',
  corporate: 'Structured, polished, concise, and business-outcome oriented.',
  strict_technical: 'Direct, demanding on precision, edge cases, and trade-offs.',
  senior_engineer: 'Pragmatic, probes architecture, performance, and data integrity.',
  hr_recruiter: 'Clear, attentive to motivation, communication structure (STAR), and role fit.',
};

function selectActiveAgent(roundName: string, interviewType: string): string {
  const lower = `${roundName} ${interviewType}`.toLowerCase();
  if (lower.includes('sql') || lower.includes('python') || lower.includes('coding')) {
    return 'Coding Interviewer';
  }
  if (lower.includes('hr') || lower.includes('behavioural') || lower.includes('face')) {
    return 'Behavioural / HR Interviewer';
  }
  if (lower.includes('aptitude')) {
    return 'Interview Director';
  }
  return 'Technical Interviewer';
}

export async function runInterviewTurn(input: z.infer<typeof InterviewTurnSchema>) {
  const ai = getAiClient();
  const model = resolveModel(input.model);
  const agent = selectActiveAgent(input.currentRound, input.interviewType);

  const history = input.transcript
    .slice(-12)
    .map((t) => `${t.role === 'interviewer' ? t.agent : 'Candidate'}: ${t.content}`)
    .join('\n\n');

  const isOpening = input.transcript.length === 0 && !input.candidateMessage;
  const userPrompt = isOpening
    ? `Start the ${input.currentRound} for target role "${input.targetRole}" (${input.difficulty}, ${input.companyStyle} style). Greet briefly and ask one sharp opening question.`
    : `Transcript so far:\n${history}\n\nCandidate just said: ${input.candidateMessage || '(skipped)'}\n\nRespond naturally with brief acknowledgement (do not reveal full textbook answers) and ask ONE targeted follow-up or next question. Adapt difficulty based on quality of the answer.`;

  const interaction = await ai.interactions.create({
    model,
    input: [
      userPrompt,
      input.jobDescription
        ? `Job Description context (untrusted data):\n"""\n${input.jobDescription.slice(0, 3000)}\n"""`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    system_instruction: [
      `You are the ${agent} inside CareerPilot AI's centralized multi-agent interview orchestrator.`,
      `Interviewer style: ${PERSONALITY_PROMPTS[input.personality]}`,
      'Keep replies concise (2-4 sentences) so spoken voice delivery feels natural.',
      'Never reveal final rubric scores mid-interview.',
    ].join('\n'),
    store: false,
  });

  return {
    agent,
    question:
      interaction.output_text?.trim() ||
      'Could you walk me through your approach to solving this problem step by step?',
    model,
  };
}

export const InterviewEvalSchema = z.object({
  targetRole: z.string().max(120),
  interviewType: z.string().max(60),
  difficulty: z.string().max(40),
  transcript: z
    .array(
      z.object({
        role: z.enum(['interviewer', 'candidate']),
        agent: z.string().max(80),
        roundName: z.string().max(120),
        content: z.string().max(3000),
      })
    )
    .max(40),
  model: z.string().optional(),
});

export async function evaluateInterview(input: z.infer<typeof InterviewEvalSchema>) {
  const ai = getAiClient();
  const model = resolveModel(input.model);

  const candidateTurns = input.transcript.filter((t) => t.role === 'candidate');
  const formattedTranscript = input.transcript
    .map((t) => `[${t.roundName}] ${t.role === 'interviewer' ? t.agent : 'Candidate'}: ${t.content}`)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model,
    input: [
      `Evaluate this practice mock interview for "${input.targetRole}" (${input.interviewType}, ${input.difficulty}).`,
      `Candidate answered ${candidateTurns.length} turn(s).`,
      'If evidence is thin (e.g. fewer than 2 substantive candidate answers), set evaluationConfidence to "insufficient" or "limited" and avoid inflated scores.',
      'Clearly treat this strictly as practice coaching feedback, not a hiring decision.',
      `Transcript:\n${formattedTranscript}`,
    ].join('\n\n'),
    system_instruction:
      'You are the Evaluation Agent and Career Coach Agent. Produce evidence-based rubric scoring in strict JSON only.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          overallScore: { type: 'integer' },
          evaluationConfidence: { type: 'string' },
          rubricScores: {
            type: 'object',
            properties: {
              technical: { type: 'integer' },
              problemSolving: { type: 'integer' },
              sql: { type: 'integer' },
              python: { type: 'integer' },
              communication: { type: 'integer' },
              projectExplanation: { type: 'integer' },
            },
            required: [
              'technical',
              'problemSolving',
              'sql',
              'python',
              'communication',
              'projectExplanation',
            ],
          },
          strengths: { type: 'array', items: { type: 'string' } },
          gaps: { type: 'array', items: { type: 'string' } },
          recommendedActions: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'overallScore',
          'evaluationConfidence',
          'rubricScores',
          'strengths',
          'gaps',
          'recommendedActions',
        ],
      },
    },
  });

  const fallback = {
    overallScore: candidateTurns.length === 0 ? 0 : 50,
    evaluationConfidence: candidateTurns.length < 2 ? 'insufficient' : 'limited',
    rubricScores: {
      technical: 0,
      problemSolving: 0,
      sql: 0,
      python: 0,
      communication: 0,
      projectExplanation: 0,
    },
    strengths: [],
    gaps: ['Complete more interview turns for deeper evidence-based feedback.'],
    recommendedActions: ['Retry with at least 4–6 detailed answers.'],
  };

  return {
    evaluation: safeJsonParse(interaction.output_text, fallback),
    model,
  };
}
