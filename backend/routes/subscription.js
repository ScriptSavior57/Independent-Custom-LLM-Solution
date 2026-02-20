import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { subscriptionLimiter } from '../middleware/rateLimit.js';
import { createSubscription, confirmSubscription, cancelSubscription, getUserSubscription, updateSubscription, reactivateSubscription } from '../services/subscriptionService.js';
import stripeService from '../services/stripeService.js';
import { getPlanPricing } from '../services/costCalculator.js';
import { UsageLog } from '../models/UsageLog.js';
import { User } from '../models/User.js';

const router = express.Router();

// Rate limit + auth
router.use(subscriptionLimiter);
router.use(authenticate);

// Get available plans
router.get('/plans', (req, res) => {
  const plans = getPlanPricing();
  res.json({
    success: true,
    plans
  });
});

// Get current subscription
router.get('/current', async (req, res, next) => {
  try {
    const subscription = await getUserSubscription(req.user._id);
    
    if (!subscription) {
      return res.json({
        success: true,
        subscription: null,
        message: 'No tienes una suscripción activa'
      });
    }

    // Get usage for current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const messageCount = await UsageLog.countDocuments({
      userId: req.user._id,
      createdAt: { $gte: startOfMonth }
    });

    let messageLimit;
    switch (subscription.plan) {
      case 'basic':
        messageLimit = 500;
        break;
      case 'premium':
        messageLimit = 1500;
        break;
      case 'business':
        messageLimit = Infinity;
        break;
      default:
        messageLimit = 500;
    }

    res.json({
      success: true,
      subscription: {
        ...subscription.toJSON(),
        usage: {
          messagesUsed: messageCount,
          messageLimit: messageLimit === Infinity ? 'unlimited' : messageLimit,
          percentageUsed: messageLimit === Infinity ? 0 : Math.round((messageCount / messageLimit) * 100)
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create subscription
router.post('/create',
  [
    body('plan')
      .isIn(['basic', 'premium', 'business']).withMessage('Plan inválido'),
    body('paymentMethodId')
      .optional()
      .notEmpty().withMessage('Método de pago requerido para Stripe'),
    body('paymentMethod')
      .optional()
      .isIn(['stripe', 'paypal', 'bank_transfer']).withMessage('Método de pago inválido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { plan, paymentMethodId, paymentMethod = 'stripe' } = req.body;
      
      // Validate payment method requirements
      if (paymentMethod === 'stripe' && !paymentMethodId) {
        return res.status(400).json({
          success: false,
          message: 'paymentMethodId requerido para Stripe'
        });
      }

      const result = await createSubscription(req.user._id, plan, paymentMethodId, paymentMethod);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Confirm subscription (after payment)
router.post('/confirm',
  [
    body('subscriptionId')
      .notEmpty().withMessage('ID de suscripción requerido')
      .isUUID().withMessage('ID de suscripción inválido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { subscriptionId } = req.body;
      const result = await confirmSubscription(subscriptionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel subscription
router.post('/cancel',
  [
    body('subscriptionId')
      .notEmpty().withMessage('ID de suscripción requerido')
      .isUUID().withMessage('ID de suscripción inválido'),
    body('immediately')
      .optional()
      .isBoolean().withMessage('immediately debe ser booleano')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { subscriptionId, immediately = false } = req.body;
      const result = await cancelSubscription(req.user._id, subscriptionId, immediately);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Update subscription (upgrade/downgrade)
router.post('/update',
  [
    body('subscriptionId')
      .notEmpty().withMessage('ID de suscripción requerido')
      .isUUID().withMessage('ID de suscripción inválido'),
    body('newPlan')
      .isIn(['basic', 'premium', 'business']).withMessage('Plan inválido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { subscriptionId, newPlan } = req.body;
      const result = await updateSubscription(req.user._id, subscriptionId, newPlan);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Reactivate subscription
router.post('/reactivate',
  [
    body('subscriptionId')
      .notEmpty().withMessage('ID de suscripción requerido')
      .isUUID().withMessage('ID de suscripción inválido')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { subscriptionId } = req.body;
      const result = await reactivateSubscription(req.user._id, subscriptionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get setup intent for payment method collection (Stripe)
router.post('/setup-intent', async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) {
      return res.status(400).json({
        success: false,
        message: 'Stripe no está configurado'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    const stripeCustomerId = await stripeService.getOrCreateCustomer(req.user._id, user.phoneNumber);
    if (!user.stripeCustomerId) {
      user.stripeCustomerId = stripeCustomerId;
      await user.save();
    }

    const setupIntent = await stripeService.createSetupIntent(stripeCustomerId);
    res.json({
      success: true,
      clientSecret: setupIntent.clientSecret
    });
  } catch (error) {
    next(error);
  }
});

// Get payment methods (Stripe)
router.get('/payment-methods', async (req, res, next) => {
  try {
    if (!stripeService.isConfigured()) {
      return res.status(400).json({
        success: false,
        message: 'Stripe no está configurado'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || !user.stripeCustomerId) {
      return res.json({
        success: true,
        paymentMethods: []
      });
    }

    const paymentMethods = await stripeService.getPaymentMethods(user.stripeCustomerId);
    res.json({
      success: true,
      paymentMethods: paymentMethods.map(pm => ({
        id: pm.id,
        type: pm.type,
        card: pm.card ? {
          brand: pm.card.brand,
          last4: pm.card.last4,
          expMonth: pm.card.exp_month,
          expYear: pm.card.exp_year
        } : null
      }))
    });
  } catch (error) {
    next(error);
  }
});

export default router;
