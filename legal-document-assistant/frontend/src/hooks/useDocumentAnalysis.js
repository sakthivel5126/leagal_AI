import { useState, useCallback } from 'react';
import { uploadDocument } from '../services/api';

const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const MAX_SIZE_MB = 10;

/**
 * Custom hook for document upload and analysis workflow.
 */
export function useDocumentAnalysis() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const validateFile = useCallback((file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Invalid file type. Please upload a PDF or DOCX document.';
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
      } else {
        throw new Error(response.error || 'Analysis failed.');
      }
    } catch (err) {
      // Provide clear, user-friendly messages for the most common failure modes.
      let message =
        err.response?.data?.error ||
        err.message ||
        'Failed to analyze document. Please try again.';

      if (err.code === 'ECONNABORTED' || message.toLowerCase().includes('timeout')) {
        message =
          'Analysis timed out. The document may be too large or the AI service is under load. ' +
          'Please try again in a moment.';
      } else if (err.code === 'ERR_NETWORK' || message.toLowerCase().includes('network')) {
        message = 'Could not reach the server. Please check your connection and try again.';
      } else if (message.toLowerCase().includes('ai service is unavailable')) {
        message = 'The AI analysis service is currently unavailable. Please ensure it is running and try again.';
      } else if (message.toLowerCase().includes('model is not available')) {
        message = 'The AI model failed to load. Please restart the AI service and try again.';
      }

      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [selectedFile]);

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
    analyzeDocument,
    reset,
  };
}
