import { Subscription } from '../models/Subscription.js';
import { logger } from '../utils/logger.js';

// Grace period duration in days
const GRACE_PERIOD_DAYS = 3;

/**
 * Subscription State Machine
 * Manages state transitions and business logic
 */

/**
 * Calculate grace period end date
 * @returns {Date} Grace period end date
 */
export const calculateGracePeriodEnd = () => {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + GRACE_PERIOD_DAYS);
  return endDate;
};

/**
 * Check if subscription is in grace period
 * @param {Object} subscription - Subscription object
 * @returns {boolean}
 */
export const isInGracePeriod = (subscription) => {
  if (!subscription.gracePeriodEnd) {
    return false;
  }
  return new Date() < new Date(subscription.gracePeriodEnd);
};

/**
 * Transition subscription to past_due state
 * @param {string} subscriptionId - Subscription ID
 * @returns {Promise<Object>} Updated subscription
 */
export const setPastDue = async (subscriptionId) => {
  try {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    subscription.status = 'past_due';
    subscription.gracePeriodEnd = calculateGracePeriodEnd();
    subscription.lastPaymentAttempt = new Date();
    subscription.paymentAttempts = (subscription.paymentAttempts || 0) + 1;
    await subscription.save();

    logger.info(`Subscription ${subscriptionId} set to past_due, grace period until ${subscription.gracePeriodEnd}`);

    return subscription;
  } catch (error) {
    logger.error('Error setting subscription to past_due:', error);
    throw error;
  }
};

/**
 * Transition subscription to unpaid state (after grace period)
 * @param {string} subscriptionId - Subscription ID
 * @returns {Promise<Object>} Updated subscription
 */
export const setUnpaid = async (subscriptionId) => {
  try {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    subscription.status = 'unpaid';
    subscription.gracePeriodEnd = null;
    await subscription.save();

    logger.info(`Subscription ${subscriptionId} set to unpaid`);

    return subscription;
  } catch (error) {
    logger.error('Error setting subscription to unpaid:', error);
    throw error;
  }
};

/**
 * Activate subscription
 * @param {string} subscriptionId - Subscription ID
 * @returns {Promise<Object>} Updated subscription
 */
export const activate = async (subscriptionId) => {
  try {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    subscription.status = 'active';
    subscription.gracePeriodEnd = null;
    subscription.paymentAttempts = 0;
    subscription.lastPaymentAttempt = null;
    await subscription.save();

    logger.info(`Subscription ${subscriptionId} activated`);

    return subscription;
  } catch (error) {
    logger.error('Error activating subscription:', error);
    throw error;
  }
};

/**
 * Cancel subscription
 * @param {string} subscriptionId - Subscription ID
 * @param {string} userId - User ID (for verification)
 * @returns {Promise<Object>} Updated subscription
 */
export const cancel = async (subscriptionId, userId) => {
  try {
    const subscription = await Subscription.findOne({
      _id: subscriptionId,
      userId
    });

    if (!subscription) {
      throw new Error('Suscripción no encontrada');
    }

    subscription.status = 'cancelled';
    subscription.autoRenew = false;
    subscription.cancelledAt = new Date();
    await subscription.save();

    logger.info(`Subscription ${subscriptionId} cancelled by user ${userId}`);

    return subscription;
  } catch (error) {
    logger.error('Error cancelling subscription:', error);
    throw error;
  }
};

/**
 * Check and update subscription states (run periodically)
 * Moves past_due subscriptions to unpaid after grace period
 * @returns {Promise<number>} Number of subscriptions updated
 */
export const checkAndUpdateStates = async () => {
  try {
    const now = new Date();
    const pastDueSubscriptions = await Subscription.find({
      status: 'past_due',
      gracePeriodEnd: {
        $lte: now
      }
    });

    let updatedCount = 0;
    for (const subscription of pastDueSubscriptions) {
      await setUnpaid(subscription._id);
      updatedCount++;
    }

    logger.info(`Updated ${updatedCount} subscriptions from past_due to unpaid`);

    return updatedCount;
  } catch (error) {
    logger.error('Error checking subscription states:', error);
    throw error;
  }
};

/**
 * Get subscriptions requiring dunning emails
 * @returns {Promise<Array>} Subscriptions needing dunning
 */
export const getSubscriptionsForDunning = async () => {
  try {
    const now = new Date();
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const twoDaysFromNow = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

    // Subscriptions that need dunning emails (1 day, 2 days, 3 days before grace period ends)
    const subscriptions = await Subscription.find({
      status: 'past_due',
      gracePeriodEnd: {
        $gte: now,
        $lte: twoDaysFromNow
      }
    });

    return subscriptions;
  } catch (error) {
    logger.error('Error getting subscriptions for dunning:', error);
    throw error;
  }
};

/**
 * Check if subscription can be used
 * @param {Object} subscription - Subscription object
 * @returns {boolean}
 */
export const canUseSubscription = (subscription) => {
  if (!subscription) {
    return false;
  }

  // Active subscriptions can always be used
  if (subscription.status === 'active') {
    return true;
  }

  // Past_due subscriptions can be used during grace period
  if (subscription.status === 'past_due' && isInGracePeriod(subscription)) {
    return true;
  }

  // All other states cannot be used
  return false;
};

export default {
  calculateGracePeriodEnd,
  isInGracePeriod,
  setPastDue,
  setUnpaid,
  activate,
  cancel,
  checkAndUpdateStates,
  getSubscriptionsForDunning,
  canUseSubscription
};
