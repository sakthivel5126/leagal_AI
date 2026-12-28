import axios from 'axios';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS || '300000', 10);

export async function analyzeWithAiService(text, documentId = null) {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/analyze`,
      {
        text,
        document_id: documentId,
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: AI_TIMEOUT_MS,
      }
    );

    return response.data;
  } catch (error) {
    if (error.response) {
      const detail = error.response.data?.detail || error.response.data?.error || 'AI service error';
      throw new Error(`AI service error (${error.response.status}): ${detail}`);
    }
    if (error.code === 'ECONNREFUSED') {
      throw new Error('AI service is unavailable. Ensure the FastAPI service is running.');
    }
    throw new Error(`Failed to reach AI service: ${error.message}`);
  }
}

export async function searchLegalActs(query, limit = 10) {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/acts/search`, {
      params: { q: query, limit },
      timeout: 10000,
    });
    return response.data;
  } catch (error) {
    if (error.response) {
      const detail = error.response.data?.detail || error.response.data?.error || 'Search failed';
      throw new Error(detail);
    }
    throw new Error('AI service is unavailable for act search.');
  }
}

export async function askWithAiService(text, question) {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/ask`,
      { text, question },
      { headers: { 'Content-Type': 'application/json' }, timeout: AI_TIMEOUT_MS }
    );
    return response.data;
  } catch (error) {
    if (error.response) {
      const detail = error.response.data?.detail || error.response.data?.error || 'AI Q&A error';
      throw new Error(`AI service error (${error.response.status}): ${detail}`);
    }
    throw new Error(`Failed to reach AI service: ${error.message}`);
  }
}

export async function checkAiServiceHealth() {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/health`, { timeout: 5000 });
    return response.data;
  } catch {
    return { status: 'unavailable' };
  }
}
