import { mongoose } from '../config/database.js';

const messageSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  conversationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Conversation',
    required: true
  },
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  model: {
    type: String,
    enum: ['chatgpt', 'gemini', 'auto'],
    required: true
  },
  actualModelUsed: {
    type: String
  },
  tokensUsed: {
    type: Number,
    default: 0
  },
  cost: {
    type: Number,
    default: 0
  },
  responseTime: {
    type: Number
  }
}, {
  timestamps: true
});

messageSchema.index({ userId: 1 });
messageSchema.index({ conversationId: 1 });
messageSchema.index({ createdAt: 1 });

export const Message = mongoose.model('Message', messageSchema);
