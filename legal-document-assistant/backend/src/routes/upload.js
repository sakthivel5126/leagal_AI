import express from 'express';
import multer from 'multer';
import Document from '../models/Document.js';
import upload from '../middleware/upload.js';
import { analyzeWithAiService } from '../services/aiService.js';
import { cleanExtractedText, extractTextFromFile } from '../services/textExtractor.js';

const router = express.Router();

/**
 * POST /upload
 * Accept PDF or DOCX, extract text, forward to AI service, return analysis.
 */
router.post('/', upload.single('document'), async (req, res) => {
  let documentRecord = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please provide a PDF or DOCX document.',
      });
    }

    const { originalname, mimetype, size, buffer } = req.file;

    // Create document record in MongoDB
    documentRecord = await Document.create({
      originalName: originalname,
      mimeType: mimetype,
      fileSize: size,
      status: 'processing',
    });

    // Extract and clean text from document
    const rawText = await extractTextFromFile(buffer, mimetype);
    const cleanedText = cleanExtractedText(rawText);

    documentRecord.extractedTextLength = cleanedText.length;
    await documentRecord.save();

    // Forward to FastAPI AI service
    const analysis = await analyzeWithAiService(cleanedText, documentRecord._id.toString());

    // Persist analysis results
    documentRecord.analysis = analysis;
    documentRecord.status = 'completed';
    await documentRecord.save();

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
      documentRecord.status = 'failed';
      documentRecord.errorMessage = error.message;
      await documentRecord.save();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          error: `File too large. Maximum size is ${process.env.MAX_FILE_SIZE_MB || 10}MB.`,
        });
      }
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
    const document = await Document.findById(req.params.id);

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

export default router;
