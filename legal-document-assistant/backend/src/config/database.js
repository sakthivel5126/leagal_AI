import mongoose from 'mongoose';

/**
 * Connect to MongoDB with a fast timeout so the backend can gracefully
 * fall back to local JSON persistence if MongoDB is unavailable.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/legal_document_assistant';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log('MongoDB connected successfully');
    return true;
  } catch (error) {
    console.warn('MongoDB unavailable (%s). Using local persistent JSON store.', error.message);
    return false;
  }
}

export default connectDatabase;
