import { mongoose } from '../config/database.js';

const adminSettingsSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true
  },
  value: {
    type: String,
    required: true
  },
  description: {
    type: String
  },
  category: {
    type: String,
    enum: ['pricing', 'api', 'limits', 'general'],
    default: 'general'
  }
}, {
  timestamps: true
});

adminSettingsSchema.index({ key: 1 });
adminSettingsSchema.index({ category: 1 });

export const AdminSettings = mongoose.model('AdminSettings', adminSettingsSchema);
