import { GoogleGenAI } from '@google/genai';

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);

export function resolveModel(requested?: string): string {
  if (requested && ALLOWED_MODELS.has(requested)) return requested;
  return 'gemini-helium';
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && key !== 'MY_GEMINI_API_KEY');
}

let cachedClient: GoogleGenAI | null = null;

export function getAiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI features.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function formatAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const explicitStatus = (err as { status?: number })?.status;

  if (explicitStatus === 503 || raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'AI service requires a valid Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return {
      status: 400,
      message: 'The configured API key appears invalid. Check Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Permission denied by the AI service. Verify the key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI quota reached for now. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw.length > 220 ? `${raw.slice(0, 220)}...` : raw || 'Unexpected AI service error.',
  };
}

export function safeJsonParse<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const trimmed = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}
