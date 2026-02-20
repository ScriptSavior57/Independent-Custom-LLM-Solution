import { mongoose } from '../config/database.js';

const usageLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  messageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  subscriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  model: {
    type: String,
    enum: ['chatgpt', 'gemini', 'auto'],
    required: true
  },
  tokensUsed: {
    type: Number,
    default: 0
  },
  apiCost: {
    type: Number,
    default: 0
  },
  internalCost: {
    type: Number,
    default: 0
  },
  margin: {
    type: Number,
    default: 0.30
  }
}, {
  timestamps: true
});

usageLogSchema.index({ userId: 1 });
usageLogSchema.index({ createdAt: 1 });
usageLogSchema.index({ model: 1 });

export const UsageLog = mongoose.model('UsageLog', usageLogSchema);
