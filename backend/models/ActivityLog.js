import { mongoose } from '../config/database.js';

const activityLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  action: {
    type: String,
    maxlength: 100,
    required: true
  },
  resource: {
    type: String,
    maxlength: 100
  },
  resourceId: {
    type: String,
    maxlength: 255
  },
  details: {
    type: mongoose.Schema.Types.Mixed
  },
  ipAddress: {
    type: String,
    maxlength: 45
  }
}, {
  timestamps: { createdAt: true, updatedAt: false }
});

activityLogSchema.index({ userId: 1 });
activityLogSchema.index({ action: 1 });
activityLogSchema.index({ createdAt: 1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
