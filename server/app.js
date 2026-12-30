/**
 * Mind Chess — AI Proxy Server
 *
 * Exposes POST /api/chat and forwards to an AI provider.
 * Handles two request shapes from aiClient.js:
 *   1. Single prompt:  { prompt: string, system?: string }
 *   2. Multi-turn:     { messages: [{role, content}], system?: string }
 *
 * Provider is controlled by the AI_PROVIDER env var:
 *   "gemini"    (default) — Google Gemini, free tier at ai.google.dev
 *   "anthropic"           — Anthropic Claude, swap when you have budget
 *
 * app.js builds the server. It is started by index.js (Railway or local) or
 * function.js (Firebase Functions).
 */

import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Anthropic from '@anthropic-ai/sdk';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createPremiumGuard } from './auth.js';
import { createReportHandler } from './report.js';

// ── Config ────────────────────────────────────────────────────────────────────

const PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const MAX_TOKENS = parseInt(process.env.MAX_TOKENS || '2048', 10);

// Gemini config
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'; // free tier, better instruction-following

// Anthropic config (future upgrade path)
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-4-5';

// CORS — Capacitor Android uses capacitor://localhost and http://localhost
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean)
  .concat([
    'capacitor://localhost',
'http://localhost',
'https://localhost',      // Capacitor Android with androidScheme: https
'http://localhost:5173',  // Vite dev server
'http://localhost:3000',
'http://localhost:4173',  // Vite preview
]);

// ── Validate config ───────────────────────────────────────────────────────────

if (PROVIDER === 'gemini' && !GEMINI_API_KEY) {
  console.error('❌  GEMINI_API_KEY is not set. Get a free key at https://ai.google.dev');
  process.exit(1);
}
if (PROVIDER === 'anthropic' && !ANTHROPIC_API_KEY) {
  console.error('❌  ANTHROPIC_API_KEY is not set.');
  process.exit(1);
}

// ── AI clients ────────────────────────────────────────────────────────────────

const geminiClient = GEMINI_API_KEY
  ? new GoogleGenerativeAI(GEMINI_API_KEY)
  : null;

const anthropicClient = ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: ANTHROPIC_API_KEY })
  : null;

// ── Express setup ─────────────────────────────────────────────────────────────

const app = express();

// Trust Railway's proxy so express-rate-limit can read X-Forwarded-For correctly
app.set('trust proxy', 1);

// Firebase Functions has already read and parsed the body (and keeps rawBody).
const parseJson = express.json({ limit: '32kb' });
app.use((req, res, next) => {
  if (!req.rawBody) return parseJson(req, res, next);
  if (req.rawBody.length > 32 * 1024) return res.status(413).json({ error: 'Request too large' });
  return next();
});

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin '${origin}' not allowed`));
  },
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limit: 60 requests per minute per IP
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — slow down!' },
}));

// ── Premium guard ─────────────────────────────────────────────────────────────
// Only signed-in users who own the Master's Vault may call /api/chat.
const REQUIRE_PREMIUM = (process.env.REQUIRE_PREMIUM || 'true').toLowerCase() !== 'false';
initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'mindchess1126' });
const requirePremium = createPremiumGuard({
  verifyIdToken: (t) => getAuth().verifyIdToken(t),
  rcSecretKey: process.env.RC_SECRET_API_KEY,
  entitlementId: process.env.RC_ENTITLEMENT_ID || 'premium',
  enabled: REQUIRE_PREMIUM,
});
if (REQUIRE_PREMIUM && !process.env.RC_SECRET_API_KEY) {
  console.error('⚠️  RC_SECRET_API_KEY is not set — every AI request will be refused until it is.');
}
if (!REQUIRE_PREMIUM) console.warn('⚠️  REQUIRE_PREMIUM=false — premium check is OFF.');

// ── POST /api/report ──────────────────────────────────────────────────────────
// Any signed-in player can flag an AI reply.
app.post('/api/report', createReportHandler({
  verifyIdToken: (t) => getAuth().verifyIdToken(t),
  saveReport: (report) => getFirestore().collection('aiReports').add(report),
}));

// ── Health check ──────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => res.json({
  ok: true,
  provider: PROVIDER,
  model: PROVIDER === 'gemini' ? GEMINI_MODEL : CLAUDE_MODEL,
}));

// ── Gemini call ───────────────────────────────────────────────────────────────

async function callGemini(messages, system) {
  const model = geminiClient.getGenerativeModel({
    model: GEMINI_MODEL,
    ...(system ? { systemInstruction: system.slice(0, 2000) } : {}),
    generationConfig: { maxOutputTokens: MAX_TOKENS },
  });

  // Gemini uses {role: 'user'/'model', parts: [{text}]}
  // Map 'assistant' → 'model' for Gemini's format
  let geminiMessages = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content.slice(0, 4000) }],
  }));

  // Belt-and-suspenders: also inject the system prompt as the first user/model
  // exchange so Gemini models that ignore systemInstruction still follow it.
  if (system) {
    geminiMessages = [
      { role: 'user',  parts: [{ text: `[System instructions — follow these at all times]\n${system.slice(0, 2000)}` }] },
      { role: 'model', parts: [{ text: 'Understood. I will follow these instructions for our entire conversation.' }] },
      ...geminiMessages,
    ];
  }

  const history = geminiMessages.slice(0, -1);
  const lastMessage = geminiMessages[geminiMessages.length - 1];
  const chat = model.startChat({ history });
  const result = await chat.sendMessage(lastMessage.parts[0].text);
  return result.response.text();
}

// ── Anthropic call ────────────────────────────────────────────────────────────

async function callAnthropic(messages, system) {
  const response = await anthropicClient.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: MAX_TOKENS,
    ...(system ? { system: system.slice(0, 2000) } : {}),
    messages,
  });
  return response.content?.[0]?.text ?? '';
}

// ── POST /api/chat ────────────────────────────────────────────────────────────

app.post('/api/chat', requirePremium, async (req, res) => {
  try {
    const { prompt, messages, system } = req.body;

    // Normalise to messages array
    let normalised;
    if (Array.isArray(messages) && messages.length > 0) {
      normalised = messages
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
    } else if (typeof prompt === 'string' && prompt.trim()) {
      normalised = [{ role: 'user', content: prompt.slice(0, 4000) }];
    } else {
      return res.status(400).json({ error: 'Request must include `prompt` (string) or `messages` (array).' });
    }

    if (normalised.length === 0) {
      return res.status(400).json({ error: 'No valid messages after filtering.' });
    }

    // Gemini requires the first message to have role 'user'.
    // Drop any leading assistant messages so a bad client can't crash the server.
    const firstUserIdx = normalised.findIndex(m => m.role === 'user');
    if (firstUserIdx === -1) {
      return res.status(400).json({ error: 'At least one user message is required.' });
    }
    normalised = normalised.slice(firstUserIdx);

    const content = PROVIDER === 'anthropic'
      ? await callAnthropic(normalised, system)
      : await callGemini(normalised, system);

    return res.json({ content });

  } catch (err) {
    console.error('AI proxy error:', err?.message ?? err);
    if (err?.status) return res.status(err.status).json({ error: err.message });
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export const info = { PROVIDER, GEMINI_MODEL, CLAUDE_MODEL, ALLOWED_ORIGINS };
export default app;
