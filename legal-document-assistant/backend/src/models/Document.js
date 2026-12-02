import mongoose from 'mongoose';

const matchedActSchema = new mongoose.Schema(
  {
    actName: String,
    section: String,
    excerpt: String,
    score: Number,
  },
  { _id: false }
);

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
      matchedActs: [matchedActSchema],
      wordCount: { type: Number, default: 0 },
      sentenceCount: { type: Number, default: 0 },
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
