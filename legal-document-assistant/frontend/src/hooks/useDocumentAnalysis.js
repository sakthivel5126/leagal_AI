import { useState, useCallback, useEffect } from 'react';
import {
  uploadDocument,
  analyzePastedText,
  listDocuments,
  getDocument,
  deleteDocument,
} from '../services/api';

const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const MAX_SIZE_MB = 10;

function formatApiError(err) {
  let message =
    err.response?.data?.error ||
    err.message ||
    'Failed to analyze document. Please try again.';

  if (err.code === 'ECONNABORTED' || message.toLowerCase().includes('timeout')) {
    message = 'Analysis timed out. The document may be too large or the AI service is under load.';
  } else if (err.code === 'ERR_NETWORK' || message.toLowerCase().includes('network')) {
    message = 'Could not reach the backend server. Ensure backend (port 5000) is running.';
  } else if (message.toLowerCase().includes('ai service is unavailable')) {
    message = 'The AI analysis service is unavailable. Ensure FastAPI (port 8000) is running.';
  } else if (message.toLowerCase().includes('model is not available')) {
    message = 'The AI model failed to load. Please check the AI service logs.';
  }
  return message;
}

export function useDocumentAnalysis() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await listDocuments();
      if (res.success && Array.isArray(res.documents)) {
        setHistory(res.documents);
      }
    } catch {
      // ignore when backend is offline
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const validateFile = useCallback((file) => {
    const ext = (file.name || '').toLowerCase();
    const validExt = ext.endsWith('.pdf') || ext.endsWith('.docx') || ext.endsWith('.txt');
    if (!ALLOWED_TYPES.includes(file.type) && !validExt) {
      return 'Invalid file type. Please upload a PDF, DOCX, or TXT document.';
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return `File too large. Maximum size is ${MAX_SIZE_MB}MB.`;
    }
    return null;
  }, []);

  const handleFileSelect = useCallback((file) => {
    setError(null);
    setAnalysis(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }, [validateFile]);

  const analyzeDocument = useCallback(async () => {
    if (!selectedFile) {
      setError('Please select a document to analyze.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await uploadDocument(selectedFile);
      if (response.success && response.analysis) {
        setAnalysis(response.analysis);
        setFileName(response.fileName || selectedFile.name);
        refreshHistory();
      } else {
        throw new Error(response.error || 'Analysis failed.');
      }
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [selectedFile, refreshHistory]);

  const analyzeText = useCallback(async (text, title) => {
    if (!text || !text.trim()) {
      setError('Please paste legal document text to analyze.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setFileName(title || 'Pasted Legal Document.txt');

    try {
      const response = await analyzePastedText(text, title);
      if (response.success && response.analysis) {
        setAnalysis(response.analysis);
        setFileName(response.fileName || title);
        refreshHistory();
      } else {
        throw new Error(response.error || 'Analysis failed.');
      }
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [refreshHistory]);

  const openHistoryItem = useCallback(async (documentId) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getDocument(documentId);
      if (res.success && res.analysis) {
        setAnalysis(res.analysis);
        setFileName(res.fileName || 'Document');
      } else {
        throw new Error('This document analysis is unavailable.');
      }
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const removeHistoryItem = useCallback(async (documentId) => {
    try {
      await deleteDocument(documentId);
      setHistory((prev) => prev.filter((item) => item._id !== documentId));
    } catch {
      // ignore
    }
  }, []);

  const reset = useCallback(() => {
    setSelectedFile(null);
    setAnalysis(null);
    setFileName('');
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    selectedFile,
    setSelectedFile: handleFileSelect,
    analysis,
    fileName,
    isLoading,
    error,
    history,
    historyLoading,
    analyzeDocument,
    analyzeText,
    openHistoryItem,
    removeHistoryItem,
    reset,
  };
}
