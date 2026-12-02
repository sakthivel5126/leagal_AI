import express from 'express';
import multer from 'multer';
import upload from '../middleware/upload.js';
import { analyzeWithAiService } from '../services/aiService.js';
import { cleanExtractedText, extractTextFromFile } from '../services/textExtractor.js';
import {
  createDocumentRecord,
  deleteDocumentRecordById,
  getDocumentRecordById,
  listDocumentRecords,
  updateDocumentRecord,
} from '../services/documentStore.js';

const router = express.Router();

/**
 * GET /upload
 * List recently analyzed documents.
 */
router.get('/', async (_req, res) => {
  try {
    const documents = await listDocumentRecords(30);
    return res.status(200).json({ success: true, documents });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to list documents.' });
  }
});

/**
 * POST /upload/text
 * Analyze pasted legal document text directly.
 */
router.post('/text', async (req, res) => {
  let documentRecord = null;
  try {
    const rawText = String(req.body?.text || '');
    const title = String(req.body?.title || 'Pasted Legal Document.txt').trim() || 'Pasted Legal Document.txt';
    if (!rawText.trim()) {
      return res.status(400).json({ success: false, error: 'Please paste legal document text before analyzing.' });
    }

    const cleanedText = cleanExtractedText(rawText);
    documentRecord = await createDocumentRecord({
      originalName: title,
      mimeType: 'text/plain',
      fileSize: Buffer.byteLength(rawText, 'utf8'),
      extractedTextLength: cleanedText.length,
      status: 'processing',
    });

    const analysis = await analyzeWithAiService(cleanedText, String(documentRecord._id));
    await updateDocumentRecord(documentRecord._id, { analysis, status: 'completed' });

    return res.status(200).json({
      success: true,
      documentId: documentRecord._id,
      fileName: title,
      fileSize: documentRecord.fileSize,
      extractedTextLength: cleanedText.length,
      analysis,
    });
  } catch (error) {
    if (documentRecord) {
      await updateDocumentRecord(documentRecord._id, { status: 'failed', errorMessage: error.message });
    }
    return res.status(500).json({ success: false, error: error.message || 'Failed to analyze pasted text.' });
  }
});

/**
 * POST /upload
 * Accept PDF, DOCX, or TXT, extract text, forward to AI service, return analysis.
 */
router.post('/', upload.single('document'), async (req, res) => {
  let documentRecord = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please provide a PDF, DOCX, or TXT document.',
      });
    }

    const { originalname, mimetype, size, buffer } = req.file;

    documentRecord = await createDocumentRecord({
      originalName: originalname,
      mimeType: mimetype,
      fileSize: size,
      status: 'processing',
    });

    const rawText = await extractTextFromFile(buffer, mimetype, originalname);
    const cleanedText = cleanExtractedText(rawText);

    await updateDocumentRecord(documentRecord._id, { extractedTextLength: cleanedText.length });

    const analysis = await analyzeWithAiService(cleanedText, String(documentRecord._id));
    await updateDocumentRecord(documentRecord._id, { analysis, status: 'completed' });

    return res.status(200).json({
      success: true,
      documentId: documentRecord._id,
      fileName: originalname,
      fileSize: size,
      extractedTextLength: cleanedText.length,
      analysis,
    });
  } catch (error) {
    console.error('Upload/analysis error:', error.message);

    if (documentRecord) {
      await updateDocumentRecord(documentRecord._id, { status: 'failed', errorMessage: error.message });
    }

    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: `File too large. Maximum size is ${process.env.MAX_FILE_SIZE_MB || 10}MB.`,
      });
    }

    const statusCode = error.message.includes('Unsupported') ||
      error.message.includes('No text') ||
      error.message.includes('Invalid file')
      ? 400
      : 500;

    return res.status(statusCode).json({
      success: false,
      error: error.message || 'Failed to process document.',
    });
  }
});

/**
 * GET /upload/:id
 * Retrieve a previously analyzed document by ID.
 */
router.get('/:id', async (req, res) => {
  try {
    const document = await getDocumentRecordById(req.params.id);
    if (!document) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    return res.status(200).json({
      success: true,
      documentId: document._id,
      fileName: document.originalName,
      fileSize: document.fileSize,
      extractedTextLength: document.extractedTextLength,
      status: document.status,
      analysis: document.analysis,
      createdAt: document.createdAt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to retrieve document.' });
  }
});

/**
 * DELETE /upload/:id
 * Delete a document from analysis history.
 */
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await deleteDocumentRecordById(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }
    return res.status(200).json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to delete document.' });
  }
});

export default router;
