import mongoose from 'mongoose';

/**
 * Connect to MongoDB with graceful error handling.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/legal_document_assistant';

  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    throw error;
  }
}

export default connectDatabase;
