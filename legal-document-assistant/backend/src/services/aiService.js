import axios from 'axios';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
// Default to 5 minutes — LLM inference on CPU can take 60-300+ seconds.
// Override via AI_TIMEOUT_MS environment variable.
const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS || '300000', 10);

/**
 * Forward cleaned document text to the FastAPI AI service for analysis.
 */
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

/**
 * Check AI service health.
 */
export async function checkAiServiceHealth() {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/health`, { timeout: 5000 });
    return response.data;
  } catch {
    return { status: 'unavailable' };
  }
}
