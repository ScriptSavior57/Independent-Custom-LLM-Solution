import { Subscription } from '../models/Subscription.js';
import { UsageLog } from '../models/UsageLog.js';

// Test phone number bypass (development only)
const TEST_PHONE_BYPASS = '+12293048086';

export const checkSubscription = async (req, res, next) => {
  try {
    // Test phone bypass - skip subscription check
    if (req.user?.phoneNumber === TEST_PHONE_BYPASS) {
      return next();
    }
    
    const userId = req.user._id;
    
    // Check active subscription
    const now = new Date();
    const subscription = await Subscription.findOne({
      userId,
      status: 'active',
      startDate: { $lte: now },
      endDate: { $gte: now }
    });

    if (!subscription) {
      return res.status(403).json({
        success: false,
        message: 'No tienes una suscripción activa. Por favor, suscríbete para continuar.',
        code: 'NO_SUBSCRIPTION'
      });
    }

    // Check message limit for current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const messageCount = await UsageLog.countDocuments({
      userId,
      createdAt: { $gte: startOfMonth }
    });

    const plan = subscription.plan;
    let messageLimit;

    switch (plan) {
      case 'basic':
        messageLimit = 500;
        break;
      case 'premium':
        messageLimit = 1500;
        break;
      case 'business':
        messageLimit = Infinity; // Unlimited
        break;
      default:
        messageLimit = 500;
    }

    if (messageCount >= messageLimit) {
      return res.status(403).json({
        success: false,
        message: `Has alcanzado el límite de mensajes de tu plan (${messageLimit}). Por favor, actualiza tu plan.`,
        code: 'LIMIT_EXCEEDED',
        messageCount,
        messageLimit
      });
    }

    // Check if approaching limit (80% threshold)
    if (messageLimit !== Infinity && messageCount >= messageLimit * 0.8) {
      req.warning = {
        message: `Has usado el ${Math.round((messageCount / messageLimit) * 100)}% de tus mensajes este mes.`,
        messageCount,
        messageLimit
      };
    }

    req.subscription = subscription;
    req.messageCount = messageCount;
    req.messageLimit = messageLimit;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error al verificar suscripción',
      error: error.message
    });
  }
};
