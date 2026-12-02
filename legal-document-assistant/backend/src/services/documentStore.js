import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import Document from '../models/Document.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'documents.json');

function usingMongo() {
  return mongoose.connection.readyState === 1;
}

function readLocalDocs() {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalDocs(docs) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(docs, null, 2), 'utf8');
}

export function getStorageMode() {
  return usingMongo() ? 'mongodb' : 'local-json';
}

export async function createDocumentRecord(data) {
  if (usingMongo()) {
    return await Document.create(data);
  }
  const docs = readLocalDocs();
  const now = new Date().toISOString();
  const record = {
    _id: crypto.randomUUID(),
    originalName: data.originalName,
    mimeType: data.mimeType,
    fileSize: data.fileSize,
    extractedTextLength: data.extractedTextLength || 0,
    analysis: data.analysis || null,
    status: data.status || 'processing',
    errorMessage: data.errorMessage || null,
    createdAt: now,
    updatedAt: now,
  };
  docs.unshift(record);
  writeLocalDocs(docs);
  return record;
}

export async function updateDocumentRecord(id, patch) {
  if (usingMongo()) {
    return await Document.findByIdAndUpdate(id, patch, { new: true });
  }
  const docs = readLocalDocs();
  const idx = docs.findIndex((d) => String(d._id) === String(id));
  if (idx === -1) return null;
  docs[idx] = { ...docs[idx], ...patch, updatedAt: new Date().toISOString() };
  writeLocalDocs(docs);
  return docs[idx];
}

export async function listDocumentRecords(limit = 30) {
  if (usingMongo()) {
    return await Document.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('originalName fileSize extractedTextLength status analysis.summary createdAt')
      .lean();
  }
  return readLocalDocs()
    .slice(0, limit)
    .map((d) => ({
      _id: d._id,
      originalName: d.originalName,
      fileSize: d.fileSize,
      extractedTextLength: d.extractedTextLength,
      status: d.status,
      analysis: d.analysis ? { summary: d.analysis.summary || '' } : null,
      createdAt: d.createdAt,
    }));
}

export async function getDocumentRecordById(id) {
  if (usingMongo()) {
    return await Document.findById(id).lean();
  }
  const docs = readLocalDocs();
  return docs.find((d) => String(d._id) === String(id)) || null;
}

export async function deleteDocumentRecordById(id) {
  if (usingMongo()) {
    const deleted = await Document.findByIdAndDelete(id);
    return Boolean(deleted);
  }
  const docs = readLocalDocs();
  const next = docs.filter((d) => String(d._id) !== String(id));
  if (next.length === docs.length) return false;
  writeLocalDocs(next);
  return true;
}
