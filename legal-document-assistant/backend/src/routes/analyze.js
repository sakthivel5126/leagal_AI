// backend/src/routes/analyze.js
// Proxy route that forwards analysis requests to the FastAPI AI service.
// Expected FastAPI endpoint: http://localhost:8000/analyze

import express from 'express';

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

export default router;
