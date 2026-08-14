import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_URL,
  timeout: 1800000,
});

/**
 * Upload a legal document for AI analysis.
 * @param {File} file - PDF or DOCX file
 * @returns {Promise<Object>} Analysis response from backend
 */
export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append('document', file);

  const response = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return response.data;
}

/**
 * Retrieve a previously analyzed document by ID.
 * @param {string} documentId
 * @returns {Promise<Object>}
 */
export async function getDocument(documentId) {
  const response = await api.get(`/upload/${documentId}`);
  return response.data;
}

export default api;
