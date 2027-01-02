import express, { type Request, type Response } from 'express';
import type { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createRateLimiter } from './security.ts';

const AI_MODEL = 'gemini-helium';
/** Used when Gemini has no key or cannot answer. */
const BACKUP_MODEL = 'gpt-6-luna';
const GEMINI_WAIT_MS = 15_000;
const OPENAI_URL = 'https://api.openai.com/v1/responses';
const MAX_INPUT_CHARS = 45_000;

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

async function getGeminiClient(): Promise<GoogleGenAI | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (cachedClient && cachedKey === apiKey) return cachedClient;
  const { GoogleGenAI } = await import('@google/genai');
  cachedKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedClient;
}

const summarizeSchema = z.object({
  text: z.string().trim().min(20, 'Please provide at least 20 characters of document text.').max(MAX_INPUT_CHARS),
  mode: z.enum(['concise', 'detailed', 'bullets', 'eli5']).default('concise'),
  language: z.string().trim().max(40).default('English'),
});

const askSchema = z.object({
  text: z.string().trim().min(10, 'Please paste or load a document first.').max(MAX_INPUT_CHARS),
  question: z.string().trim().min(3, 'Please enter a question to ask about the document.').max(1200),
});

const rewriteSchema = z.object({
  text: z.string().trim().min(5, 'Please enter text to rewrite or proofread.').max(MAX_INPUT_CHARS),
  tone: z.enum(['proofread', 'professional', 'concise', 'friendly', 'formal', 'academic', 'simplify']).default('professional'),
  instructions: z.string().trim().max(400).optional(),
});

const resumeAssistSchema = z.object({
  action: z.enum(['review', 'bullets', 'cover-letter', 'summary']),
  resumeText: z.string().trim().min(15, 'Please paste your resume text or key highlights.').max(MAX_INPUT_CHARS),
  targetRole: z.string().trim().max(140).optional(),
  jobDescription: z.string().trim().max(12_000).optional(),
});

const translateSchema = z.object({
  text: z.string().trim().min(2, 'Please provide text to translate.').max(MAX_INPUT_CHARS),
  targetLanguage: z.string().trim().min(2).max(50),
  preserveTone: z.boolean().default(true),
});

function mapAiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  const statusMatch =
    typeof err === 'object' && err !== null && 'status' in err ? Number((err as { status?: unknown }).status) : NaN;

  if (statusMatch === 429 || /RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'The AI service is currently rate-limited or has reached its quota. Please wait a moment and try again.',
    };
  }
  if (statusMatch === 403 || statusMatch === 401 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 503,
      code: 'AI_KEY_INVALID',
      message: 'The AI service credentials could not be verified on the server. Please check the configured API key.',
    };
  }
  if (statusMatch === 404 || /NOT_FOUND/i.test(raw)) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      message: 'The requested AI model is temporarily unavailable.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    message: 'Could not generate an AI response right now. Please try again in a few seconds.',
  };
}

/** The library's own time limit does not always fire on long waits, so this one uses a plain timer. */
async function withTimeLimit<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('The AI model took too long (timeout).')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function askGemini(ai: GoogleGenAI, systemInstruction: string, userPrompt: string, maxMs: number): Promise<string> {
  const deadline = Date.now() + maxMs;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const timeLeft = deadline - Date.now();
      const interaction = await withTimeLimit(
        ai.interactions.create(
          {
            model: AI_MODEL,
            system_instruction: systemInstruction,
            input: userPrompt,
            // The model thinks at length by default, which made people wait half a minute for a sentence.
            generation_config: { thinking_level: 'minimal' },
            store: false,
          },
          { timeout: timeLeft, maxRetries: 0 }
        ),
        timeLeft
      );
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Empty response received from AI model.');
      }
      return text;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : '';
      const retryable = /503|500|UNAVAILABLE|fetch failed|ECONNRESET|timeout/i.test(msg);
      if (!retryable || attempt === 1 || deadline - Date.now() < 3_000) break;
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/** OpenAI bills every call and these tools are public, so the number of calls in a day is limited. */
let openAiDay = '';
let openAiCalls = 0;

function takeOpenAiCall(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== openAiDay) {
    openAiDay = today;
    openAiCalls = 0;
  }
  const setting = process.env.OPENAI_DAILY_LIMIT?.trim();
  const limit = setting && Number.isFinite(Number(setting)) ? Number(setting) : 300;
  if (openAiCalls >= limit) return false;
  openAiCalls += 1;
  return true;
}

interface OpenAiResponse {
  status?: string;
  output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}

async function askOpenAi(apiKey: string, instructions: string, input: string): Promise<string> {
  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: BACKUP_MODEL, instructions, input, max_output_tokens: 16_000, reasoning: { effort: 'low' }, store: false }),
    signal: AbortSignal.timeout(45_000),
  });
  // The reply to a failed call can repeat part of the key, so only the status is kept.
  if (!res.ok) throw Object.assign(new Error(`OpenAI answered ${res.status}`), { status: res.status });
  const data = (await res.json()) as OpenAiResponse;
  const text = (data.output ?? [])
    .filter((item) => item.type === 'message')
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === 'output_text')
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (!text) throw new Error('Empty response received from AI model.');
  return data.status === 'incomplete' ? `${text}\n\n(The answer was too long and stops here. Try a shorter text.)` : text;
}

/** Asks Gemini first, then OpenAI if Gemini has no key or fails. */
export async function runTextInteraction(systemInstruction: string, userPrompt: string): Promise<string> {
  const ai = await getGeminiClient();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!ai && !openAiKey) throw Object.assign(new Error('No AI key is configured'), { missingKey: true });

  let geminiError: unknown;
  if (ai) {
    try {
      // With a backup ready there is no reason to wait long for a slow answer.
      return await askGemini(ai, systemInstruction, userPrompt, openAiKey ? GEMINI_WAIT_MS : 60_000);
    } catch (err) {
      geminiError = err;
      console.error(`[ai] Gemini failed (${mapAiError(err).code})`);
    }
  }
  if (!openAiKey) throw geminiError;
  if (!takeOpenAiCall()) throw geminiError ?? Object.assign(new Error('Daily limit reached'), { status: 429 });
  try {
    return await askOpenAi(openAiKey, systemInstruction, userPrompt);
  } catch (err) {
    console.error(`[ai] OpenAI failed (${mapAiError(err).code})`);
    throw err;
  }
}

function sendAiError(res: Response, err: unknown) {
  if ((err as { missingKey?: boolean }).missingKey) {
    return res.status(503).json({ error: 'AI tools are not configured on this server yet.', code: 'AI_NOT_CONFIGURED' });
  }
  const mapped = mapAiError(err);
  return res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
}

export function createAiRouter() {
  const router = express.Router();
  const aiLimiter = createRateLimiter({ windowMs: 60_000, max: 25 });

  router.get('/status', (_req: Request, res: Response) => {
    const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const openAi = Boolean(process.env.OPENAI_API_KEY?.trim());
    return res.json({ available: gemini || openAi, model: openAi && !gemini ? BACKUP_MODEL : AI_MODEL });
  });

  router.use(aiLimiter);

  router.post('/summarize', async (req: Request, res: Response) => {
    const parsed = summarizeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid summarize request.' });
    }
    const { text, mode, language } = parsed.data;
    const styleGuide =
      mode === 'concise'
        ? 'Produce a crisp executive summary (3–4 sentences), followed by 4–6 key takeaway bullets, and a short "Action Items / Dates" section if any appear in the text.'
        : mode === 'detailed'
        ? 'Produce a structured, comprehensive summary organized by clear section headings, preserving key figures, commitments, names, and dates.'
        : mode === 'bullets'
        ? 'Return only clear, scannable bullet points grouped by topic, highlighting numbers, deadlines, and decisions.'
        : 'Explain the document in clear, everyday plain language that anyone without specialist background can understand in 1 minute, using short paragraphs and simple analogies only when accurate.';

    const system = `You are a precise document summarization engine for AmchiPDF.
Write strictly in ${language}.
Use ONLY facts present in the provided document text — never invent statistics, dates, or claims.
Format cleanly with plain headings and bullet points using standard Markdown. Do not add conversational filler or self-references.`;

    try {
      const output = await runTextInteraction(system, `${styleGuide}\n\nDocument text:\n"""\n${text}\n"""`);
      return res.json({ result: output, mode, language });
    } catch (err) {
      return sendAiError(res, err);
    }
  });

  router.post('/ask', async (req: Request, res: Response) => {
    const parsed = askSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid document question request.' });
    }
    const { text, question } = parsed.data;
    const system = `You are a careful document Q&A analyst for AmchiPDF.
Answer the user's question using ONLY information contained in the provided document.
When helpful, quote short exact phrases or figures from the document to back up your answer.
If the document does not contain the answer, clearly state: "That information is not mentioned in the provided document."
Respond clearly and concisely in clean Markdown.`;

    try {
      const output = await runTextInteraction(
        system,
        `Document text:\n"""\n${text}\n"""\n\nUser question:\n${question}`
      );
      return res.json({ result: output });
    } catch (err) {
      return sendAiError(res, err);
    }
  });

  router.post('/rewrite', async (req: Request, res: Response) => {
    const parsed = rewriteSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid rewrite request.' });
    }
    const { text, tone, instructions } = parsed.data;
    const toneMap: Record<typeof tone, string> = {
      proofread: 'Fix spelling, grammar, punctuation, and awkward phrasing while preserving the author’s voice and meaning.',
      professional: 'Rewrite in clear, confident, workplace-ready business English.',
      concise: 'Shorten and tighten the text by removing filler and repetition without losing any important facts.',
      friendly: 'Rewrite with a warm, approachable, natural conversational tone.',
      formal: 'Rewrite in polished, formal prose suitable for executive or official correspondence.',
      academic: 'Rewrite in objective, rigorous academic prose with clear logical flow.',
      simplify: 'Rewrite in simple, plain, easy-to-read language suitable for a broad international audience.',
    };

    const system = `You are an expert editor and writing assistant for AmchiPDF.
Task: ${toneMap[tone]}
${instructions ? `Additional user instructions: ${instructions}` : ''}
Preserve all factual details, numbers, and names. Output the improved text directly first, followed by a brief "---\nKey changes" bullet list (max 4 bullets) if helpful.`;

    try {
      const output = await runTextInteraction(system, text);
      return res.json({ result: output, tone });
    } catch (err) {
      return sendAiError(res, err);
    }
  });

  router.post('/resume-assist', async (req: Request, res: Response) => {
    const parsed = resumeAssistSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resume assistant request.' });
    }
    const { action, resumeText, targetRole, jobDescription } = parsed.data;

    const actionPrompts: Record<typeof action, string> = {
      review:
        'Provide a candid, actionable ATS & recruiter review covering: (1) Strengths, (2) Missing keywords or weak phrasing, (3) 4–6 specific bullet upgrades, and (4) Formatting/clarity tips. Do not invent fake metrics.',
      bullets:
        'Rewrite the provided experience into crisp, impact-driven resume bullet points starting with strong action verbs. Use "[X]" placeholders wherever a real metric would help rather than inventing numbers.',
      'cover-letter':
        'Write a tailored, modern, concise 3-paragraph cover letter (under 280 words) grounded strictly in the candidate experience provided. No generic clichés or placeholders except [Company Name] / [Hiring Manager] when missing.',
      summary:
        'Write 3 distinct, ATS-friendly professional summary options (2–3 lines each): (A) Concise & Direct, (B) Impact-Focused, and (C) Career-Transition / Growth.',
    };

    const system = `You are a seasoned career strategist and ATS resume editor for AmchiPDF.
Never fabricate employers, degrees, certifications, or numerical achievements not stated in the input.
Format cleanly in readable Markdown.`;

    const prompt = [
      actionPrompts[action],
      targetRole ? `Target role: ${targetRole}` : '',
      jobDescription ? `Job description:\n"""\n${jobDescription}\n"""` : '',
      `Candidate resume / experience notes:\n"""\n${resumeText}\n"""`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const output = await runTextInteraction(system, prompt);
      return res.json({ result: output, action });
    } catch (err) {
      return sendAiError(res, err);
    }
  });

  router.post('/translate', async (req: Request, res: Response) => {
    const parsed = translateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid translation request.' });
    }
    const { text, targetLanguage, preserveTone } = parsed.data;
    const system = `You are a professional human-grade translator for AmchiPDF.
Translate the user text accurately into ${targetLanguage}.
${preserveTone ? 'Preserve the original tone, formatting, line breaks, lists, numbers, and proper nouns.' : 'Prioritize natural clarity in the target language.'}
Return only the translated text with no extra commentary.`;

    try {
      const output = await runTextInteraction(system, text);
      return res.json({ result: output, targetLanguage });
    } catch (err) {
      return sendAiError(res, err);
    }
  });

  return router;
}
