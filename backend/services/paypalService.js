import paypal from '@paypal/checkout-server-sdk';
import { logger } from '../utils/logger.js';
import { getPlanPricing } from './costCalculator.js';

// PayPal environment setup
let paypalClient = null;

const getPayPalClient = () => {
  if (!paypalClient) {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
    const mode = process.env.PAYPAL_MODE || 'sandbox';

    if (!clientId || !clientSecret) {
      return null;
    }

    const environment = mode === 'production'
      ? new paypal.core.LiveEnvironment(clientId, clientSecret)
      : new paypal.core.SandboxEnvironment(clientId, clientSecret);

    paypalClient = new paypal.core.PayPalHttpClient(environment);
  }
  return paypalClient;
};

/**
 * Get PayPal plan ID for subscription plan
 * @param {string} plan - Plan name (basic, premium, business)
 * @returns {string} PayPal plan ID
 */
const getPayPalPlanId = (plan) => {
  const planIds = {
    basic: process.env.PAYPAL_PLAN_BASIC || 'P-basic',
    premium: process.env.PAYPAL_PLAN_PREMIUM || 'P-premium',
    business: process.env.PAYPAL_PLAN_BUSINESS || 'P-business'
  };
  return planIds[plan];
};

/**
 * Create PayPal billing plan
 * @param {string} planName - Plan name
 * @param {number} amount - Monthly amount
 * @param {string} currency - Currency code (USD, EUR, etc.)
 * @returns {Promise<string>} PayPal plan ID
 */
export const createBillingPlan = async (planName, amount, currency = 'USD') => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.billingPlans.BillingPlansCreateRequest();
    request.requestBody({
      product_id: process.env.PAYPAL_PRODUCT_ID || 'PROD-DEFAULT',
      name: planName,
      description: `${planName} Plan - Monthly Subscription`,
      status: 'ACTIVE',
      billing_cycles: [{
        frequency: {
          interval_unit: 'MONTH',
          interval_count: 1
        },
        tenure_type: 'REGULAR',
        sequence: 1,
        total_cycles: 0, // 0 = infinite
        pricing_scheme: {
          fixed_price: {
            value: amount.toString(),
            currency_code: currency
          }
        }
      }],
      payment_preferences: {
        auto_bill_outstanding: true,
        setup_fee: {
          value: '0',
          currency_code: currency
        },
        setup_fee_failure_action: 'CONTINUE',
        payment_failure_threshold: 3
      }
    });

    const response = await client.execute(request);
    return response.result.id;
  } catch (error) {
    logger.error('Error creating PayPal billing plan:', error);
    throw error;
  }
};

/**
 * Create PayPal subscription
 * @param {string} planId - PayPal plan ID
 * @param {string} returnUrl - Return URL after approval
 * @param {string} cancelUrl - Cancel URL
 * @returns {Promise<Object>} Subscription object with approval URL
 */
export const createSubscription = async (planId, returnUrl, cancelUrl) => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsCreateRequest();
    request.requestBody({
      plan_id: planId,
      start_time: new Date(Date.now() + 60000).toISOString(), // Start 1 minute from now
      application_context: {
        brand_name: 'AI Chat Platform',
        locale: 'es-MX',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'SUBSCRIBE_NOW',
        payment_method: {
          payer_selected: 'PAYPAL',
          payee_preferred: 'IMMEDIATE_PAYMENT_REQUIRED'
        },
        return_url: returnUrl,
        cancel_url: cancelUrl
      }
    });

    const response = await client.execute(request);
    
    // Extract approval URL from links
    const approvalLink = response.result.links.find(link => link.rel === 'approve');
    
    return {
      subscriptionId: response.result.id,
      status: response.result.status,
      approvalUrl: approvalLink?.href,
      links: response.result.links
    };
  } catch (error) {
    logger.error('Error creating PayPal subscription:', error);
    throw error;
  }
};

/**
 * Execute PayPal subscription (after user approval)
 * @param {string} subscriptionId - PayPal subscription ID
 * @returns {Promise<Object>} Executed subscription
 */
export const executeSubscription = async (subscriptionId) => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsGetRequest(subscriptionId);
    const response = await client.execute(request);

    return {
      subscriptionId: response.result.id,
      status: response.result.status,
      planId: response.result.plan_id,
      startTime: response.result.start_time,
      createTime: response.result.create_time
    };
  } catch (error) {
    logger.error('Error executing PayPal subscription:', error);
    throw error;
  }
};

/**
 * Get PayPal subscription details
 * @param {string} subscriptionId - PayPal subscription ID
 * @returns {Promise<Object>} Subscription details
 */
export const getSubscription = async (subscriptionId) => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsGetRequest(subscriptionId);
    const response = await client.execute(request);

    return response.result;
  } catch (error) {
    logger.error('Error retrieving PayPal subscription:', error);
    throw error;
  }
};

/**
 * Cancel PayPal subscription
 * @param {string} subscriptionId - PayPal subscription ID
 * @param {string} reason - Cancellation reason
 * @returns {Promise<Object>} Cancellation result
 */
export const cancelSubscription = async (subscriptionId, reason = 'User requested cancellation') => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsCancelRequest(subscriptionId);
    request.requestBody({
      reason: reason
    });

    await client.execute(request);

    return {
      success: true,
      subscriptionId,
      cancelledAt: new Date()
    };
  } catch (error) {
    logger.error('Error cancelling PayPal subscription:', error);
    throw error;
  }
};

/**
 * Suspend PayPal subscription
 * @param {string} subscriptionId - PayPal subscription ID
 * @param {string} reason - Suspension reason
 * @returns {Promise<Object>} Suspension result
 */
export const suspendSubscription = async (subscriptionId, reason = 'Payment failed') => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsSuspendRequest(subscriptionId);
    request.requestBody({
      reason: reason
    });

    await client.execute(request);

    return {
      success: true,
      subscriptionId,
      suspendedAt: new Date()
    };
  } catch (error) {
    logger.error('Error suspending PayPal subscription:', error);
    throw error;
  }
};

/**
 * Reactivate PayPal subscription
 * @param {string} subscriptionId - PayPal subscription ID
 * @returns {Promise<Object>} Reactivation result
 */
export const reactivateSubscription = async (subscriptionId) => {
  try {
    const client = getPayPalClient();
    if (!client) {
      throw new Error('PayPal no está configurado');
    }

    const request = new paypal.subscriptions.SubscriptionsActivateRequest(subscriptionId);
    request.requestBody({
      reason: 'Payment method updated'
    });

    await client.execute(request);

    return {
      success: true,
      subscriptionId,
      reactivatedAt: new Date()
    };
  } catch (error) {
    logger.error('Error reactivating PayPal subscription:', error);
    throw error;
  }
};

/**
 * Convert currency (simple conversion, in production use real-time rates)
 * @param {number} amount - Amount to convert
 * @param {string} fromCurrency - Source currency
 * @param {string} toCurrency - Target currency
 * @returns {number} Converted amount
 */
export const convertCurrency = (amount, fromCurrency, toCurrency) => {
  // Simple conversion rates (in production, use real-time API)
  const rates = {
    USD: { EUR: 0.92, MXN: 17.0 },
    EUR: { USD: 1.09, MXN: 18.5 },
    MXN: { USD: 0.059, EUR: 0.054 }
  };

  if (fromCurrency === toCurrency) {
    return amount;
  }

  const rate = rates[fromCurrency]?.[toCurrency];
  if (!rate) {
    logger.warn(`Currency conversion rate not found: ${fromCurrency} to ${toCurrency}`);
    return amount; // Return original if rate not found
  }

  return parseFloat((amount * rate).toFixed(2));
};

/**
 * Get PayPal plan ID for plan name
 * @param {string} plan - Plan name
 * @returns {string} PayPal plan ID
 */
export const getPlanId = (plan) => {
  return getPayPalPlanId(plan);
};

/**
 * Check if PayPal is configured
 * @returns {boolean}
 */
export const isConfigured = () => {
  return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
};

export default {
  createBillingPlan,
  createSubscription,
  executeSubscription,
  getSubscription,
  cancelSubscription,
  suspendSubscription,
  reactivateSubscription,
  convertCurrency,
  getPlanId,
  isConfigured
};
