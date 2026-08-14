import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

/**
 * Validate uploaded file type.
 */
export function validateFileType(mimetype) {
  return ALLOWED_MIME_TYPES[mimetype] || null;
}

/**
 * Extract raw text from PDF buffer using pdf-parse.
 */
async function extractFromPdf(buffer) {
  const data = await pdfParse(buffer);
  return data.text || '';
}

/**
 * Extract raw text from DOCX buffer using mammoth.
 */
async function extractFromDocx(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return result.value || '';
}

/**
 * Extract text from uploaded file based on MIME type.
 */
export async function extractTextFromFile(buffer, mimetype) {
  const fileType = validateFileType(mimetype);

  if (!fileType) {
    throw new Error('Unsupported file type. Only PDF and DOCX are allowed.');
  }

  let rawText = '';

  if (fileType === 'pdf') {
    rawText = await extractFromPdf(buffer);
  } else if (fileType === 'docx') {
    rawText = await extractFromDocx(buffer);
  }

  if (!rawText || !rawText.trim()) {
    throw new Error('No text could be extracted from the document.');
  }

  return rawText;
}

/**
 * Clean extracted text before sending to AI service.
 * Basic normalization — full preprocessing happens in FastAPI.
 */
export function cleanExtractedText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}
