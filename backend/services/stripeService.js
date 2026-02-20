import Stripe from 'stripe';
import { logger } from '../utils/logger.js';
import { getPlanPricing } from './costCalculator.js';

// Lazy initialization of Stripe client
let stripeClient = null;

const getStripeClient = () => {
  if (!stripeClient && process.env.STRIPE_SECRET_KEY) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2024-11-20.acacia'
    });
  }
  return stripeClient;
};

/**
 * Create or retrieve Stripe customer
 * @param {string} userId - User ID
 * @param {string} phoneNumber - User phone number
 * @param {string} email - User email (optional)
 * @returns {Promise<string>} Stripe customer ID
 */
export const getOrCreateCustomer = async (userId, phoneNumber, email = null) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    // Check if customer already exists (by metadata)
    const existingCustomers = await stripe.customers.list({
      limit: 1,
      metadata: { userId }
    });

    if (existingCustomers.data.length > 0) {
      return existingCustomers.data[0].id;
    }

    // Create new customer
    const customer = await stripe.customers.create({
      phone: phoneNumber,
      email: email,
      metadata: {
        userId: userId
      }
    });

    logger.info(`Created Stripe customer ${customer.id} for user ${userId}`);
    return customer.id;
  } catch (error) {
    logger.error('Error creating Stripe customer:', error);
    throw error;
  }
};

/**
 * Create setup intent for payment method collection
 * @param {string} customerId - Stripe customer ID
 * @returns {Promise<Object>} Setup intent with client secret
 */
export const createSetupIntent = async (customerId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      payment_method_types: ['card']
    });

    return {
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id
    };
  } catch (error) {
    logger.error('Error creating setup intent:', error);
    throw error;
  }
};

/**
 * Attach payment method to customer
 * @param {string} paymentMethodId - Payment method ID
 * @param {string} customerId - Customer ID
 * @returns {Promise<Object>} Payment method object
 */
export const attachPaymentMethod = async (paymentMethodId, customerId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    // Attach payment method
    const paymentMethod = await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customerId
    });

    // Set as default payment method
    await stripe.customers.update(customerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId
      }
    });

    return paymentMethod;
  } catch (error) {
    logger.error('Error attaching payment method:', error);
    throw error;
  }
};

/**
 * Get Stripe price ID for plan
 * @param {string} plan - Plan name (basic, premium, business)
 * @returns {string} Stripe price ID
 */
export const getStripePriceId = (plan) => {
  // These should be created in Stripe dashboard and stored in AdminSettings
  const priceIds = {
    basic: process.env.STRIPE_PRICE_BASIC || 'price_basic',
    premium: process.env.STRIPE_PRICE_PREMIUM || 'price_premium',
    business: process.env.STRIPE_PRICE_BUSINESS || 'price_business'
  };
  return priceIds[plan];
};

/**
 * Create Stripe subscription
 * @param {string} customerId - Stripe customer ID
 * @param {string} plan - Plan name
 * @param {string} paymentMethodId - Payment method ID
 * @returns {Promise<Object>} Subscription object
 */
export const createSubscription = async (customerId, plan, paymentMethodId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const priceId = getStripePriceId(plan);

    // Create subscription
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      payment_behavior: 'default_incomplete',
      payment_settings: {
        save_default_payment_method: 'on_subscription'
      },
      expand: ['latest_invoice.payment_intent']
    });

    return {
      subscriptionId: subscription.id,
      status: subscription.status,
      clientSecret: subscription.latest_invoice.payment_intent?.client_secret,
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000)
    };
  } catch (error) {
    logger.error('Error creating Stripe subscription:', error);
    throw error;
  }
};

/**
 * Update Stripe subscription (upgrade/downgrade)
 * @param {string} subscriptionId - Stripe subscription ID
 * @param {string} newPlan - New plan name
 * @returns {Promise<Object>} Updated subscription
 */
export const updateSubscription = async (subscriptionId, newPlan) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const newPriceId = getStripePriceId(newPlan);

    const updatedSubscription = await stripe.subscriptions.update(subscriptionId, {
      items: [{
        id: subscription.items.data[0].id,
        price: newPriceId
      }],
      proration_behavior: 'always_invoice' // Charge/credit for proration
    });

    return {
      subscriptionId: updatedSubscription.id,
      status: updatedSubscription.status,
      currentPeriodStart: new Date(updatedSubscription.current_period_start * 1000),
      currentPeriodEnd: new Date(updatedSubscription.current_period_end * 1000)
    };
  } catch (error) {
    logger.error('Error updating Stripe subscription:', error);
    throw error;
  }
};

/**
 * Cancel Stripe subscription
 * @param {string} subscriptionId - Stripe subscription ID
 * @param {boolean} immediately - Cancel immediately or at period end
 * @returns {Promise<Object>} Cancelled subscription
 */
export const cancelSubscription = async (subscriptionId, immediately = false) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    if (immediately) {
      const cancelled = await stripe.subscriptions.cancel(subscriptionId);
      return {
        subscriptionId: cancelled.id,
        status: cancelled.status,
        cancelledAt: new Date()
      };
    } else {
      const updated = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true
      });
      return {
        subscriptionId: updated.id,
        status: updated.status,
        willCancelAt: new Date(updated.current_period_end * 1000)
      };
    }
  } catch (error) {
    logger.error('Error cancelling Stripe subscription:', error);
    throw error;
  }
};

/**
 * Reactivate cancelled subscription
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Reactivated subscription
 */
export const reactivateSubscription = async (subscriptionId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const subscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: false
    });

    return {
      subscriptionId: subscription.id,
      status: subscription.status
    };
  } catch (error) {
    logger.error('Error reactivating Stripe subscription:', error);
    throw error;
  }
};

/**
 * Get subscription details
 * @param {string} subscriptionId - Stripe subscription ID
 * @returns {Promise<Object>} Subscription details
 */
export const getSubscription = async (subscriptionId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice', 'default_payment_method']
    });

    return subscription;
  } catch (error) {
    logger.error('Error retrieving Stripe subscription:', error);
    throw error;
  }
};

/**
 * Get customer's payment methods
 * @param {string} customerId - Stripe customer ID
 * @returns {Promise<Array>} List of payment methods
 */
export const getPaymentMethods = async (customerId) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type: 'card'
    });

    return paymentMethods.data;
  } catch (error) {
    logger.error('Error retrieving payment methods:', error);
    throw error;
  }
};

/**
 * Get customer invoices
 * @param {string} customerId - Stripe customer ID
 * @param {number} limit - Number of invoices to retrieve
 * @returns {Promise<Array>} List of invoices
 */
export const getInvoices = async (customerId, limit = 10) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new Error('Stripe no está configurado');
    }

    const invoices = await stripe.invoices.list({
      customer: customerId,
      limit: limit
    });

    return invoices.data;
  } catch (error) {
    logger.error('Error retrieving invoices:', error);
    throw error;
  }
};

/**
 * Check if Stripe is configured
 * @returns {boolean}
 */
export const isConfigured = () => {
  return !!process.env.STRIPE_SECRET_KEY;
};

export default {
  getOrCreateCustomer,
  createSetupIntent,
  attachPaymentMethod,
  createSubscription,
  updateSubscription,
  cancelSubscription,
  reactivateSubscription,
  getSubscription,
  getPaymentMethods,
  getInvoices,
  getStripePriceId,
  isConfigured
};
