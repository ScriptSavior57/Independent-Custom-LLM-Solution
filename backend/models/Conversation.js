import { mongoose } from '../config/database.js';

const conversationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    maxlength: 255,
    default: 'Nueva conversación'
  },
  modelUsed: {
    type: String,
    enum: ['chatgpt', 'gemini', 'auto'],
    default: 'auto'
  },
  messageCount: {
    type: Number,
    default: 0
  },
  totalTokens: {
    type: Number,
    default: 0
  },
  totalCost: {
    type: Number,
    default: 0
  },
  archived: {
    type: Boolean,
    default: false
  },
  archivedAt: {
    type: Date
  }
}, {
  timestamps: true
});

conversationSchema.pre('save', function(next) {
  if (!this.title || this.title === 'Nueva conversación') {
    this.title = `Conversación ${new Date().toLocaleDateString('es-MX')}`;
  }
  next();
});

conversationSchema.index({ userId: 1 });
conversationSchema.index({ archived: 1 });
conversationSchema.index({ createdAt: 1 });
conversationSchema.index({ userId: 1, archived: 1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
