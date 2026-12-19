import { z } from 'zod';
import { getAiClient, resolveModel, safeJsonParse } from './client.ts';

export const CodeReviewSchema = z.object({
  problemTitle: z.string().min(1).max(200),
  problemDescription: z.string().max(3000),
  language: z.enum(['sql', 'python', 'javascript', 'java']),
  code: z.string().min(1).max(12000),
  sqlExecutionSample: z.string().max(3000).optional(),
  mode: z.enum(['hint', 'review', 'project_review']).default('review'),
  model: z.string().optional(),
});

export async function evaluateOrHintCode(input: z.infer<typeof CodeReviewSchema>) {
  const ai = getAiClient();
  const model = resolveModel(input.model);

  if (input.mode === 'hint') {
    const interaction = await ai.interactions.create({
      model,
      input: [
        `Problem: ${input.problemTitle}`,
        input.problemDescription,
        `Language: ${input.language}`,
        `Candidate's current attempt:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
        'Give ONE controlled, progressive hint without revealing the full solution.',
      ].join('\n\n'),
      system_instruction:
        'You are the Coding Interviewer. Guide thinking concisely without handing over finished code.',
      store: false,
    });
    return { hint: interaction.output_text?.trim() || 'Check edge cases and grouping grain.', model };
  }

  const executionContext = input.sqlExecutionSample
    ? `Actual SQLite WASM execution output:\n${input.sqlExecutionSample}`
    : 'Note: Remote code execution sandbox (Judge0) is not configured in this environment, so perform static code analysis ONLY. Do NOT claim that you executed or ran this code.';

  const interaction = await ai.interactions.create({
    model,
    input: [
      `Problem: ${input.problemTitle}`,
      input.problemDescription,
      `Language: ${input.language}`,
      executionContext,
      `Submitted code:\n\`\`\`${input.language}\n${input.code}\n\`\`\``,
      input.mode === 'project_review'
        ? 'Review structure, readability, error handling, documentation, testing, and security concerns.'
        : 'Evaluate correctness, edge cases, time/space complexity, and one clear improvement.',
    ].join('\n\n'),
    system_instruction:
      'Return structured JSON strictly. Be honest: never claim code was executed unless actual SQL execution output was supplied.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          passed: { type: 'boolean' },
          score: { type: 'integer' },
          feedback: { type: 'string' },
          timeComplexity: { type: 'string' },
          spaceComplexity: { type: 'string' },
          edgeCasesMissed: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'passed',
          'score',
          'feedback',
          'timeComplexity',
          'spaceComplexity',
          'edgeCasesMissed',
          'improvements',
        ],
      },
    },
  });

  const fallback = {
    passed: false,
    score: 0,
    feedback: 'Could not parse AI review.',
    timeComplexity: 'Unknown',
    spaceComplexity: 'Unknown',
    edgeCasesMissed: [],
    improvements: [],
  };

  return {
    review: safeJsonParse(interaction.output_text, fallback),
    executedInSandbox: Boolean(input.sqlExecutionSample),
    model,
  };
}

// Optional Judge0 external execution proxy (only runs if env vars are set)
export async function executeViaJudge0IfConfigured(
  language: 'python' | 'javascript' | 'java',
  code: string
): Promise<{ configured: boolean; stdout?: string; stderr?: string; status?: string }> {
  const apiUrl = process.env.JUDGE0_API_URL?.trim();
  const apiKey = process.env.JUDGE0_API_KEY?.trim();
  if (!apiUrl) {
    return { configured: false };
  }

  // Strictly validate HTTPS/HTTP endpoint (no arbitrary SSRF from client)
  if (!apiUrl.startsWith('https://') && !apiUrl.startsWith('http://')) {
    return { configured: false };
  }

  const languageIds: Record<string, number> = {
    python: 71,
    javascript: 63,
    java: 62,
  };

  const resp = await fetch(`${apiUrl.replace(/\/$/, '')}/submissions?base64_encoded=false&wait=true`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { 'X-RapidAPI-Key': apiKey } : {}),
    },
    body: JSON.stringify({
      source_code: code,
      language_id: languageIds[language] || 71,
    }),
  });

  if (!resp.ok) {
    return { configured: true, status: `Sandbox returned HTTP ${resp.status}` };
  }
  const data = (await resp.json()) as {
    stdout?: string;
    stderr?: string;
    compile_output?: string;
    status?: { description?: string };
  };
  return {
    configured: true,
    stdout: data.stdout || '',
    stderr: data.stderr || data.compile_output || '',
    status: data.status?.description || 'Completed',
  };
}
