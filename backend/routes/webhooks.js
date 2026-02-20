import express from 'express';
import Stripe from 'stripe';
import { Subscription } from '../models/Subscription.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { setPastDue, activate, setUnpaid } from '../services/subscriptionStateMachine.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Lazy initialization of Stripe client
let stripeClient = null;

const getStripeClient = () => {
  if (!stripeClient && process.env.STRIPE_SECRET_KEY) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
};

// Stripe webhook endpoint
router.post('/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const stripe = getStripeClient();
  if (!stripe) {
    return res.status(500).json({ error: 'Stripe no está configurado' });
  }

  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    logger.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;
      
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;
      
      case 'invoice.payment_action_required':
        await handlePaymentActionRequired(event.data.object);
        break;
      
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;
      
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;
      
      case 'customer.subscription.trial_will_end':
        await handleTrialWillEnd(event.data.object);
        break;
      
      default:
        logger.info(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    logger.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// PayPal webhook endpoint
router.post('/paypal', express.json(), async (req, res) => {
  try {
    const eventType = req.body.event_type;
    const resource = req.body.resource;

    logger.info(`PayPal webhook received: ${eventType}`);

    switch (eventType) {
      case 'BILLING.SUBSCRIPTION.CREATED':
        await handlePayPalSubscriptionCreated(resource);
        break;
      
      case 'BILLING.SUBSCRIPTION.ACTIVATED':
        await handlePayPalSubscriptionActivated(resource);
        break;
      
      case 'BILLING.SUBSCRIPTION.CANCELLED':
        await handlePayPalSubscriptionCancelled(resource);
        break;
      
      case 'PAYMENT.SALE.COMPLETED':
        await handlePayPalPaymentCompleted(resource);
        break;
      
      case 'PAYMENT.SALE.DENIED':
        await handlePayPalPaymentDenied(resource);
        break;
      
      default:
        logger.info(`Unhandled PayPal event type: ${eventType}`);
    }

    res.json({ received: true });
  } catch (error) {
    logger.error('PayPal webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// Stripe webhook handlers
async function handlePaymentSucceeded(invoice) {
  const stripeSubscriptionId = invoice.subscription;
  
  const subscription = await Subscription.findOne({
    stripeSubscriptionId
  });

  if (subscription) {
    // Activate subscription
    await activate(subscription._id);
    
    subscription.startDate = new Date(invoice.period_start * 1000);
    subscription.endDate = new Date(invoice.period_end * 1000);
    await subscription.save();
    
    // Create or update invoice
    await Invoice.findOneAndUpdate(
      { paymentId: invoice.id },
      {
        paymentId: invoice.id,
        userId: subscription.userId,
        subscriptionId: subscription._id,
        invoiceNumber: invoice.number || `INV-${invoice.id}`,
        amount: invoice.amount_paid / 100,
        currency: invoice.currency.toUpperCase(),
        status: 'paid',
        paymentMethod: 'stripe',
        paidAt: new Date(invoice.status_transitions.paid_at * 1000),
        totalAmount: invoice.amount_due / 100,
        items: invoice.lines.data.map(line => ({
          description: line.description,
          amount: line.amount / 100,
          quantity: line.quantity
        }))
      },
      { upsert: true, new: true }
    );
    
    logger.info(`Subscription ${subscription._id} activated/renewed, invoice ${invoice.id} paid`);
  }
}

async function handlePaymentFailed(invoice) {
  const stripeSubscriptionId = invoice.subscription;
  
  const subscription = await Subscription.findOne({
    where: { stripeSubscriptionId }
  });

  if (subscription) {
    // Set to past_due state (includes grace period)
    await setPastDue(subscription.id);
    
    // Create failed payment record
    await Payment.create({
      userId: subscription.userId,
      subscriptionId: subscription._id,
      paymentMethod: 'stripe',
      amount: invoice.amount_due / 100,
      currency: invoice.currency.toUpperCase(),
      status: 'failed',
      externalPaymentId: invoice.payment_intent,
      failureReason: invoice.last_payment_error?.message || 'Payment failed',
      metadata: {
        invoiceId: invoice.id,
        attemptCount: invoice.attempt_count
      }
    });
    
    logger.info(`Payment failed for subscription ${subscription._id}, set to past_due`);
  }
}

async function handlePaymentActionRequired(invoice) {
  const stripeSubscriptionId = invoice.subscription;
  
  const subscription = await Subscription.findOne({
    stripeSubscriptionId
  });

  if (subscription) {
    logger.info(`Payment action required for subscription ${subscription._id}, invoice ${invoice.id}`);
    // Could send notification to user here
  }
}

async function handleSubscriptionUpdated(stripeSubscription) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: stripeSubscription.id
  });

  if (subscription) {
    // Map Stripe status to our status
    let status = subscription.status;
    if (stripeSubscription.status === 'active') {
      status = 'active';
    } else if (stripeSubscription.status === 'past_due') {
      status = 'past_due';
    } else if (stripeSubscription.status === 'canceled' || stripeSubscription.status === 'unpaid') {
      status = stripeSubscription.status === 'canceled' ? 'cancelled' : 'unpaid';
    }

    subscription.status = status;
    subscription.startDate = new Date(stripeSubscription.current_period_start * 1000);
    subscription.endDate = new Date(stripeSubscription.current_period_end * 1000);
    await subscription.save();
  }
}

async function handleSubscriptionDeleted(stripeSubscription) {
  const subscription = await Subscription.findOne({
    stripeSubscriptionId: stripeSubscription.id
  });

  if (subscription) {
    subscription.status = 'cancelled';
    subscription.cancelledAt = new Date();
    await subscription.save();
  }
}

async function handleTrialWillEnd(subscription) {
  const stripeSubscriptionId = subscription.id;
  
  const dbSubscription = await Subscription.findOne({
    stripeSubscriptionId
  });

  if (dbSubscription) {
    logger.info(`Trial will end for subscription ${dbSubscription._id}`);
    // Could send notification to user here
  }
}

// PayPal webhook handlers
async function handlePayPalSubscriptionCreated(resource) {
  logger.info(`PayPal subscription created: ${resource.id}`);
  // Subscription is created but not yet activated
}

async function handlePayPalSubscriptionActivated(resource) {
  const paypalSubscriptionId = resource.id;
  
  const subscription = await Subscription.findOne({
    paypalSubscriptionId
  });

  if (subscription) {
    await activate(subscription._id);
    subscription.startDate = new Date(resource.start_time);
    subscription.endDate = new Date(new Date(resource.start_time).setMonth(new Date(resource.start_time).getMonth() + 1));
    await subscription.save();
    
    logger.info(`PayPal subscription ${subscription._id} activated`);
  }
}

async function handlePayPalSubscriptionCancelled(resource) {
  const paypalSubscriptionId = resource.id;
  
  const subscription = await Subscription.findOne({
    paypalSubscriptionId
  });

  if (subscription) {
    subscription.status = 'cancelled';
    subscription.cancelledAt = new Date();
    await subscription.save();
    
    logger.info(`PayPal subscription ${subscription._id} cancelled`);
  }
}

async function handlePayPalPaymentCompleted(resource) {
  // Create invoice for completed payment
  const transactionId = resource.id;
  const amount = parseFloat(resource.amount.total);
  const currency = resource.amount.currency;
  
  logger.info(`PayPal payment completed: ${transactionId}, amount: ${amount} ${currency}`);
  
  // Find subscription by PayPal transaction metadata or subscription ID
  // This would need to be stored when creating the subscription
}

async function handlePayPalPaymentDenied(resource) {
  const transactionId = resource.id;
  
  logger.info(`PayPal payment denied: ${transactionId}`);
  
  // Find subscription and set to past_due
  // This would need transaction-to-subscription mapping
}

export default router;
