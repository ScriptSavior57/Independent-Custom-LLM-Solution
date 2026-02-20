import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { getPlanPricing } from './costCalculator.js';
import { logger } from '../utils/logger.js';
import stripeService from './stripeService.js';
import paypalService from './paypalService.js';
import { activate, cancel as cancelState, setPastDue } from './subscriptionStateMachine.js';

export const createSubscription = async (userId, plan, paymentMethodId, paymentMethod = 'stripe') => {
  try {
    const pricing = getPlanPricing();
    const planDetails = pricing[plan];

    if (!planDetails) {
      throw new Error('Plan inválido');
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    // Calculate dates
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);

    let subscription;
    let clientSecret = null;
    let approvalUrl = null;

    if (paymentMethod === 'stripe') {
      if (!stripeService.isConfigured()) {
        throw new Error('Stripe no está configurado');
      }

      // Get or create Stripe customer
      const stripeCustomerId = await stripeService.getOrCreateCustomer(userId, user.phoneNumber);
      if (!user.stripeCustomerId) {
        user.stripeCustomerId = stripeCustomerId;
        await user.save();
      }

      // Attach payment method
      await stripeService.attachPaymentMethod(paymentMethodId, stripeCustomerId);

      // Create Stripe subscription
      const stripeResult = await stripeService.createSubscription(stripeCustomerId, plan, paymentMethodId);

      // Create subscription in database
      subscription = await Subscription.create({
        userId,
        plan,
        status: 'pending',
        startDate: stripeResult.currentPeriodStart,
        endDate: stripeResult.currentPeriodEnd,
        amount: planDetails.price,
        currency: planDetails.currency,
        paymentMethod: 'stripe',
        stripeSubscriptionId: stripeResult.subscriptionId,
        paymentId: paymentMethodId,
        autoRenew: true
      });

      clientSecret = stripeResult.clientSecret;
    } else if (paymentMethod === 'paypal') {
      if (!paypalService.isConfigured()) {
        throw new Error('PayPal no está configurado');
      }

      const planId = paypalService.getPlanId(plan);
      const returnUrl = `${process.env.FRONTEND_URL}/subscription/success`;
      const cancelUrl = `${process.env.FRONTEND_URL}/subscription/cancel`;

      const paypalResult = await paypalService.createSubscription(planId, returnUrl, cancelUrl);

      // Create subscription in database
      subscription = await Subscription.create({
        userId,
        plan,
        status: 'pending',
        startDate,
        endDate,
        amount: planDetails.price,
        currency: planDetails.currency,
        paymentMethod: 'paypal',
        paypalSubscriptionId: paypalResult.subscriptionId,
        paymentId: paypalResult.subscriptionId,
        autoRenew: true
      });

      approvalUrl = paypalResult.approvalUrl;
    } else {
      throw new Error('Método de pago no soportado');
    }

    return {
      success: true,
      subscription,
      clientSecret,
      approvalUrl
    };
  } catch (error) {
    logger.error('Error creating subscription:', error);
    throw error;
  }
};

export const confirmSubscription = async (subscriptionId) => {
  try {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    if (subscription.paymentMethod === 'stripe' && subscription.stripeSubscriptionId) {
      if (!stripeService.isConfigured()) {
        throw new Error('Stripe no está configurado');
      }

      const stripeSubscription = await stripeService.getSubscription(subscription.stripeSubscriptionId);

      if (stripeSubscription.status === 'active') {
        await activate(subscription._id);
        subscription.startDate = new Date(stripeSubscription.current_period_start * 1000);
        subscription.endDate = new Date(stripeSubscription.current_period_end * 1000);
        await subscription.save();

        return {
          success: true,
          subscription
        };
      }

      throw new Error('La suscripción de Stripe no está activa');
    } else if (subscription.paymentMethod === 'paypal' && subscription.paypalSubscriptionId) {
      if (!paypalService.isConfigured()) {
        throw new Error('PayPal no está configurado');
      }

      const paypalSubscription = await paypalService.getSubscription(subscription.paypalSubscriptionId);

      if (paypalSubscription.status === 'ACTIVE') {
        await activate(subscription._id);
        subscription.startDate = new Date(paypalSubscription.start_time);
        subscription.endDate = new Date(new Date(paypalSubscription.start_time).setMonth(new Date(paypalSubscription.start_time).getMonth() + 1));
        await subscription.save();

        return {
          success: true,
          subscription
        };
      }

      throw new Error('La suscripción de PayPal no está activa');
    }

    throw new Error('Método de pago no válido');
  } catch (error) {
    logger.error('Error confirming subscription:', error);
    throw error;
  }
};

export const cancelSubscription = async (userId, subscriptionId, immediately = false) => {
  try {
    const subscription = await Subscription.findOne({
      _id: subscriptionId,
      userId
    });

    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    // Cancel in payment provider
    if (subscription.paymentMethod === 'stripe' && subscription.stripeSubscriptionId) {
      if (stripeService.isConfigured()) {
        await stripeService.cancelSubscription(subscription.stripeSubscriptionId, immediately);
      }
    } else if (subscription.paymentMethod === 'paypal' && subscription.paypalSubscriptionId) {
      if (paypalService.isConfigured()) {
        await paypalService.cancelSubscription(subscription.paypalSubscriptionId, 'User requested cancellation');
      }
    }

    // Update subscription state
    await cancelState(subscriptionId, userId);

    return {
      success: true,
      message: immediately 
        ? 'Suscripción cancelada inmediatamente.'
        : 'Suscripción cancelada. Continuará hasta el final del período actual.'
    };
  } catch (error) {
    logger.error('Error canceling subscription:', error);
    throw error;
  }
};

export const updateSubscription = async (userId, subscriptionId, newPlan) => {
  try {
    const subscription = await Subscription.findOne({
      _id: subscriptionId,
      userId
    });

    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    if (subscription.paymentMethod === 'stripe' && subscription.stripeSubscriptionId) {
      if (!stripeService.isConfigured()) {
        throw new Error('Stripe no está configurado');
      }

      const updated = await stripeService.updateSubscription(subscription.stripeSubscriptionId, newPlan);
      
      subscription.plan = newPlan;
      subscription.startDate = updated.currentPeriodStart;
      subscription.endDate = updated.currentPeriodEnd;
      
      const pricing = getPlanPricing();
      subscription.amount = pricing[newPlan].price;
      
      await subscription.save();

      return {
        success: true,
        subscription
      };
    }

    throw new Error('Upgrade/downgrade solo disponible para suscripciones de Stripe');
  } catch (error) {
    logger.error('Error updating subscription:', error);
    throw error;
  }
};

export const getUserSubscription = async (userId) => {
  try {
    const subscription = await Subscription.findOne({
      userId,
      status: 'active'
    })
      .sort({ createdAt: -1 });

    return subscription;
  } catch (error) {
    logger.error('Error getting subscription:', error);
    throw error;
  }
};

export const reactivateSubscription = async (userId, subscriptionId) => {
  try {
    const subscription = await Subscription.findOne({
      _id: subscriptionId,
      userId
    });

    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    if (subscription.paymentMethod === 'stripe' && subscription.stripeSubscriptionId) {
      if (stripeService.isConfigured()) {
        await stripeService.reactivateSubscription(subscription.stripeSubscriptionId);
        await activate(subscription._id);
        return { success: true, subscription };
      }
    } else if (subscription.paymentMethod === 'paypal' && subscription.paypalSubscriptionId) {
      if (paypalService.isConfigured()) {
        await paypalService.reactivateSubscription(subscription.paypalSubscriptionId);
        await activate(subscription._id);
        return { success: true, subscription };
      }
    }

    throw new Error('No se puede reactivar esta suscripción');
  } catch (error) {
    logger.error('Error reactivating subscription:', error);
    throw error;
  }
};
