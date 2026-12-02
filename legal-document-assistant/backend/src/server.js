import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import connectDatabase from './config/database.js';
import uploadRoutes from './routes/upload.js';
import analyzeRoutes from './routes/analyze.js';
import { checkAiServiceHealth, searchLegalActs } from './services/aiService.js';
import { getStorageMode } from './services/documentStore.js';

const app = express();
const PORT = process.env.PORT || 5000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',');

app.use(cors({
  origin: ALLOWED_ORIGINS.map((origin) => origin.trim()),
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} | ${req.method} ${req.path}`);
  next();
});

app.get('/health', async (_req, res) => {
  const aiHealth = await checkAiServiceHealth();
  res.json({
    status: 'healthy',
    service: 'legal-document-assistant-backend',
    storage: getStorageMode(),
    mongodb: getStorageMode() === 'mongodb' ? 'connected' : 'fallback-json',
    aiService: aiHealth,
  });
});

app.get('/acts/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.status(400).json({ success: false, error: 'Query must be at least 2 characters.' });
    }
    const limit = Math.min(25, Math.max(1, parseInt(req.query.limit || '10', 10) || 10));
    const data = await searchLegalActs(q, limit);
    return res.json({ success: true, ...data });
  } catch (error) {
    return res.status(502).json({ success: false, error: error.message });
  }
});

app.use('/upload', uploadRoutes);
app.use('/api/analyze', analyzeRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found.' });
});

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.message);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      error: `File too large. Maximum size is ${process.env.MAX_FILE_SIZE_MB || 10}MB.`,
    });
  }

  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error.',
  });
});

async function startServer() {
  await connectDatabase();
  const server = app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT} (storage: ${getStorageMode()})`);
    console.log(`AI Service URL: ${process.env.AI_SERVICE_URL || 'http://localhost:8000'}`);
  });
  server.timeout = 1800000;
}

startServer();
