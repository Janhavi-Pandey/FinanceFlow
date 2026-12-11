import express from 'express';
import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createClient } from '@supabase/supabase-js';
import { rateLimit } from 'express-rate-limit';

dotenv.config();

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, 'dist');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

const authClient = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  : null;

const app = express();

// CORS configuration
app.use((req, res, next) => {
  const allowedOrigin = process.env.FRONTEND_URL;
  const requestOrigin = req.headers.origin;

  if (requestOrigin && requestOrigin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

app.disable('x-powered-by');

app.use(express.json({ limit: '100kb' }));

const analyzeRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || 'unauthenticated'
});

// Serve frontend files when a local build exists
if (existsSync(distDir)) {
  app.get('/', (req, res) => res.redirect('/homepage.html'));
  app.use(express.static(distDir));
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Verify Supabase user
async function requireSupabaseUser(req, res, next) {
  if (!authClient) {
    return res.status(503).json({
      error: 'Supabase authentication is not configured on the server.'
    });
  }

  const authorization = req.get('authorization') || '';
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);

  if (!tokenMatch) {
    return res.status(401).json({
      error: 'Authentication is required.'
    });
  }

  try {
    const { data: userData, error: authError } =
      await authClient.auth.getUser(tokenMatch[1]);

    if (authError || !userData.user) {
      return res.status(401).json({
        error: 'Your session is invalid or expired.'
      });
    }

    req.userId = userData.user.id;
    return next();

  } catch (error) {
    console.error('Analysis authentication failed:', error.message);

    return res.status(401).json({
      error: 'Unable to verify your session.'
    });
  }
}

// Validate transaction data
function isValidTransaction(item) {
  if (
    !item ||
    typeof item.description !== 'string' ||
    item.description.length > 200 ||
    typeof item.category !== 'string' ||
    item.category.length > 80 ||
    !Number.isFinite(Number(item.amount)) ||
    Number(item.amount) <= 0 ||
    !['income', 'expense'].includes(item.type) ||
    typeof item.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(item.date)
  ) {
    return false;
  }

  const parsedDate = new Date(`${item.date}T00:00:00.000Z`);

  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === item.date
  );
}

// AI transaction analysis endpoint
app.post(
  '/api/analyze-transactions',
  requireSupabaseUser,
  analyzeRateLimit,
  async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: 'AI analysis is not configured on the server.'
      });
    }

    const { transactions } = req.body || {};

    if (!Array.isArray(transactions) || transactions.length > 500) {
      return res.status(400).json({
        error: 'transactions must be an array of at most 500 entries.'
      });
    }

    if (!transactions.length || !transactions.every(isValidTransaction)) {
      return res.status(400).json({
        error: 'Add valid transactions before requesting analysis.'
      });
    }

    try {
      const model = ai.getGenerativeModel({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash'
      });

      const prompt = `
You are a personal finance assistant.

Analyze these transactions:
${JSON.stringify(transactions)}

Return:
1. A short financial health summary.
2. Main spending pattern.
3. Three practical money-management tips.

Keep the response under 500 words. Use clear headings and bullet points. Do not invent information.
`;

      const result = await model.generateContent(prompt);

      return res.json({
        insights: result.response.text()
      });

    } catch (error) {
      console.error('Gemini analysis failed:', error.message);

      return res.status(502).json({
        error: 'The analysis service is temporarily unavailable.'
      });
    }
  }
);

// Error handling
app.use((error, req, res, next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request body is too large.'
    });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Request body must be valid JSON.'
    });
  }

  return next(error);
});

// Start server when executed directly
const entrypointPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : null;

const isDirectExecution =
  entrypointPath?.toLowerCase() ===
  fileURLToPath(import.meta.url).toLowerCase();

let server = null;

if (isDirectExecution) {
  const port = Number(process.env.PORT) || 3000;

  server = app.listen(port, () => {
    console.log(`FinanceFlow API listening on port ${port}`);
  });
}

export { app, server };
export default app;
