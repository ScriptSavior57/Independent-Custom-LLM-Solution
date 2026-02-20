import { mongoose } from '../config/database.js';

const userSchema = new mongoose.Schema({
  phoneNumber: {
    type: String,
    required: true,
    unique: true,
    maxlength: 20,
    match: /^\+?[1-9]\d{1,14}$/
  },
  phoneVerified: {
    type: Boolean,
    default: false
  },
  verificationCode: {
    type: String,
    maxlength: 6
  },
  verificationCodeExpires: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isAdmin: {
    type: Boolean,
    default: false
  },
  freeTrialUsed: {
    type: Boolean,
    default: false
  },
  freeTrialMessagesUsed: {
    type: Number,
    default: 0
  },
  lastLogin: {
    type: Date
  },
  ipAddress: {
    type: String
  },
  stripeCustomerId: {
    type: String
  },
  adminEmail: {
    type: String,
    maxlength: 255,
    unique: true,
    sparse: true
  },
  adminPasswordHash: {
    type: String,
    maxlength: 255
  },
  adminRole: {
    type: String,
    maxlength: 20,
    enum: ['super_admin', 'support', 'finance']
  }
}, {
  timestamps: true
});

userSchema.index({ phoneNumber: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ adminEmail: 1 });
userSchema.index({ adminRole: 1 });

export const User = mongoose.model('User', userSchema);
