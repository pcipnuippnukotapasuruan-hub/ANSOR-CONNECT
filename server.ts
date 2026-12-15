import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  getHealthPayload,
  processSmartLetterOcr,
  processTalentMatch,
} from './api/_lib/geminiHandlers';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Ensure Google Sign-In popup works cleanly across browsers and hosted environments
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

app.use(express.json({ limit: '35mb' }));

app.get('/api/health', (_req, res) => {
  res.json(getHealthPayload());
});

// AI SMART LETTER OCR & EXTRACTION ENDPOINT
app.post('/api/smart-letter/ocr', async (req, res) => {
  const result = await processSmartLetterOcr(req.body);
  return res.status(result.status).json(result.body);
});

// AI TALENT MATCHING ENDPOINT
app.post('/api/talent/match', async (req, res) => {
  const result = await processTalentMatch(req.body);
  return res.status(result.status).json(result.body);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[ANSOR CONNECT] Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
