import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function getSessionToken() {
  let token = localStorage.getItem('legal-ai-session');
  if (!token) {
    token = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    localStorage.setItem('legal-ai-session', token);
  }
  return token;
}

const api = axios.create({
  baseURL: API_URL,
  timeout: 1800000,
});

api.interceptors.request.use((config) => {
  config.headers['X-Session-Token'] = getSessionToken();
  return config;
});

export async function getHealth() {
  const response = await api.get('/health', { timeout: 5000 });
  return response.data;
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append('document', file);

  const response = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return response.data;
}

export async function analyzePastedText(text, title = 'Pasted Legal Text.txt') {
  const response = await api.post('/upload/text', { text, title });
  return response.data;
}

export async function listDocuments() {
  const response = await api.get('/upload');
  return response.data;
}

export async function getDocument(documentId) {
  const response = await api.get(`/upload/${documentId}`);
  return response.data;
}

export async function deleteDocument(documentId) {
  const response = await api.delete(`/upload/${documentId}`);
  return response.data;
}

export async function searchLegalActs(query, limit = 10) {
  const response = await api.get('/acts/search', { params: { q: query, limit } });
  return response.data;
}

export async function askDocumentQuestion(documentId, question, text = '') {
  const response = await api.post('/api/analyze/ask', { documentId, question, text });
  return response.data;
}

export default api;
