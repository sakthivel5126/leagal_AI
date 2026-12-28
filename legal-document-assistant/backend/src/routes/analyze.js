// backend/src/routes/analyze.js
// Proxy route that forwards analysis requests to the FastAPI AI service.
// Expected FastAPI endpoint: http://localhost:8000/analyze

import express from 'express';
import { askWithAiService } from '../services/aiService.js';
import { getDocumentRecordById } from '../services/documentStore.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { text, document_id } = req.body;
    if (!text) {
      return res.status(400).json({ success: false, error: 'Missing `text` in request body' });
    }

    const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
    const response = await fetch(`${aiServiceUrl}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, document_id })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ success: false, error: data.error || 'AI service error' });
    }
    return res.json({ success: true, ...data });
  } catch (err) {
    console.error('Error in /api/analyze route:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/ask', async (req, res) => {
  try {
    const { documentId, text, question } = req.body || {};
    const q = String(question || '').trim();
    if (q.length < 2) {
      return res.status(400).json({ success: false, error: 'Please enter a valid question.' });
    }
    let docText = String(text || '').trim();
    if (!docText && documentId) {
      const record = await getDocumentRecordById(documentId);
      const clientSession = String(req.headers['x-session-token'] || '').trim();
      if (!record || (record.sessionToken && clientSession && record.sessionToken !== clientSession)) {
        return res.status(404).json({ success: false, error: 'Document not found or access denied.' });
      }
      docText = record.extractedText || '';
    }
    if (!docText) {
      return res.status(400).json({ success: false, error: 'Document text or valid documentId is required.' });
    }
    const result = await askWithAiService(docText, q);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(502).json({ success: false, error: err.message || 'Q&A failed.' });
  }
});

export default router;
