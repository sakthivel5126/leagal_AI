import mongoose from 'mongoose';

/**
 * MongoDB schema for storing document upload metadata and analysis results.
 */
const documentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    extractedTextLength: { type: Number, default: 0 },
    analysis: {
      summary: String,
      keyFacts: [String],
      clauses: [String],
      rights: [String],
      dates: [String],
      legalPhrases: [String],
      risks: [String],
    },
    status: {
      type: String,
      enum: ['processing', 'completed', 'failed'],
      default: 'processing',
    },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

const Document = mongoose.model('Document', documentSchema);

export default Document;
