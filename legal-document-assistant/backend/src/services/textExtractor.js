import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
};

export function validateFileType(mimetype, filename = '') {
  if (ALLOWED_MIME_TYPES[mimetype]) return ALLOWED_MIME_TYPES[mimetype];
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.txt')) return 'txt';
  return null;
}

async function extractFromPdf(buffer) {
  const data = await pdfParse(buffer);
  return data.text || '';
}

async function extractFromDocx(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return result.value || '';
}

export async function extractTextFromFile(buffer, mimetype, filename = '') {
  const fileType = validateFileType(mimetype, filename);

  if (!fileType) {
    throw new Error('Unsupported file type. Only PDF, DOCX, and TXT are allowed.');
  }

  let rawText = '';
  if (fileType === 'pdf') {
    rawText = await extractFromPdf(buffer);
  } else if (fileType === 'docx') {
    rawText = await extractFromDocx(buffer);
  } else if (fileType === 'txt') {
    rawText = buffer.toString('utf8');
  }

  if (!rawText || !rawText.trim()) {
    throw new Error('No text could be extracted from the document.');
  }

  return rawText;
}

export function cleanExtractedText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}
