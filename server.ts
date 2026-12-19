import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { formatAiError, isGeminiConfigured } from './server/ai/client.ts';
import { MentorRequestSchema, runMentorChat, streamMentorChat } from './server/ai/mentor.ts';
import {
  analyzeSkillGap,
  analyzeUploadedDocument,
  DocumentAnalyzeSchema,
  FlashcardGenSchema,
  generateFlashcards,
  generateQuiz,
  generateWeeklyReport,
  QuizGenSchema,
  SkillGapSchema,
  WeeklyReportSchema,
} from './server/ai/learning.ts';
import {
  evaluateInterview,
  InterviewEvalSchema,
  InterviewTurnSchema,
  runInterviewTurn,
} from './server/ai/interview-orchestrator.ts';
import {
  CodeReviewSchema,
  evaluateOrHintCode,
  executeViaJudge0IfConfigured,
} from './server/ai/code-evaluator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

// Simple per-IP rate limiter for AI routes
const requestBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const now = Date.now();
  const bucket = requestBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    requestBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (bucket.count >= 45) {
    return res.status(429).json({ error: 'Rate limit reached. Please wait a minute and retry.' });
  }
  bucket.count += 1;
  return next();
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: isGeminiConfigured(),
    judge0Configured: Boolean(process.env.JUDGE0_API_URL?.trim()),
  });
});

app.post('/api/ai/mentor', aiRateLimit, async (req, res) => {
  try {
    const parsed = MentorRequestSchema.parse(req.body);
    const result = await runMentorChat(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid mentor request payload.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/mentor/stream', aiRateLimit, async (req, res) => {
  try {
    const parsed = MentorRequestSchema.parse(req.body);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    await streamMentorChat(parsed, (text) => {
      res.write(`data: ${JSON.stringify({ text })}\n\n`);
    });
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const { status, message } = formatAiError(err);
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    } else {
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
});

app.post('/api/ai/flashcards', aiRateLimit, async (req, res) => {
  try {
    const parsed = FlashcardGenSchema.parse(req.body);
    const result = await generateFlashcards(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid flashcard generation request.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/quiz', aiRateLimit, async (req, res) => {
  try {
    const parsed = QuizGenSchema.parse(req.body);
    const result = await generateQuiz(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid quiz generation request.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/document/analyze', aiRateLimit, async (req, res) => {
  try {
    const parsed = DocumentAnalyzeSchema.parse(req.body);
    const result = await analyzeUploadedDocument(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid document analysis payload.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/skill-gap', aiRateLimit, async (req, res) => {
  try {
    const parsed = SkillGapSchema.parse(req.body);
    const result = await analyzeSkillGap(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Provide a job description of at least 20 characters.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/weekly-report', aiRateLimit, async (req, res) => {
  try {
    const parsed = WeeklyReportSchema.parse(req.body);
    const result = await generateWeeklyReport(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid weekly report payload.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/interview/turn', aiRateLimit, async (req, res) => {
  try {
    const parsed = InterviewTurnSchema.parse(req.body);
    const result = await runInterviewTurn(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid interview turn request.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/interview/evaluate', aiRateLimit, async (req, res) => {
  try {
    const parsed = InterviewEvalSchema.parse(req.body);
    const result = await evaluateInterview(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid interview evaluation payload.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/code/review', aiRateLimit, async (req, res) => {
  try {
    const parsed = CodeReviewSchema.parse(req.body);
    const result = await evaluateOrHintCode(parsed);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid code review request.' });
    }
    const { status, message } = formatAiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/code/execute', aiRateLimit, async (req, res) => {
  try {
    const schema = z.object({
      language: z.enum(['python', 'javascript', 'java']),
      code: z.string().min(1).max(12000),
    });
    const parsed = schema.parse(req.body);
    const result = await executeViaJudge0IfConfigured(parsed.language, parsed.code);
    res.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid code execution request.' });
    }
    res.status(500).json({ error: 'Remote code execution request failed.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CareerPilot AI server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
