import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { chatLimiter } from '../middleware/rateLimit.js';
import { checkSubscription } from '../middleware/subscriptionCheck.js';
import { routeToAI } from '../services/aiOrchestrator.js';
import { logUsage } from '../services/usageTracker.js';
import { broadcastMessage } from '../services/socketService.js';
import { Message } from '../models/Message.js';
import { Conversation } from '../models/Conversation.js';
import { User } from '../models/User.js';

const router = express.Router();

// All chat routes require authentication
router.use(authenticate);

// Check free trial or subscription
router.use(async (req, res, next) => {
  // Test phone bypass - skip all checks
  if (req.user?.phoneNumber === '+12293048086') {
    return next();
  }
  
  const user = await User.findById(req.user._id);
  
  // If user has used free trial, require subscription
  if (user.freeTrialUsed) {
    return checkSubscription(req, res, next);
  }
  
  // Otherwise, allow free trial
  next();
});

// Send message (rate limited)
router.post('/message',
  chatLimiter,
  [
    body('message')
      .notEmpty().withMessage('El mensaje no puede estar vacío')
      .isLength({ max: 4000 }).withMessage('El mensaje es demasiado largo'),
    body('model')
      .isIn(['chatgpt', 'gemini', 'auto']).withMessage('Modelo inválido'),
    body('conversationId')
      .optional()
      .isUUID().withMessage('ID de conversación inválido')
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

      const { message, model, conversationId } = req.body;
      const userId = req.user._id;
      const user = await User.findById(userId);

      // Check free trial limit
      if (!user.freeTrialUsed && user.freeTrialMessagesUsed >= 5) {
        user.freeTrialUsed = true;
        await user.save();
        return res.status(403).json({
          success: false,
          message: 'Has agotado tu prueba gratuita. Por favor suscríbete para continuar.',
          code: 'TRIAL_EXPIRED'
        });
      }

      // Get or create conversation
      let conversation;
      if (conversationId) {
        conversation = await Conversation.findOne({
          _id: conversationId,
          userId
        });
        if (!conversation) {
          return res.status(404).json({
            success: false,
            message: 'Conversación no encontrada'
          });
        }
      } else {
        // Create new conversation
        conversation = await Conversation.create({
          userId,
          modelUsed: model,
          title: message.substring(0, 50) // Use first 50 chars as title
        });
      }

      const convId = conversation._id;

      // Get conversation history
      const history = await Message.find({
        userId,
        conversationId: convId
      })
        .sort({ createdAt: 1 })
        .limit(20); // Last 20 messages for context

      // Build messages array for AI
      const messages = [
        ...history.map(msg => ({
          role: msg.role,
          content: msg.content
        })),
        {
          role: 'user',
          content: message
        }
      ];

      // Call AI router
      const aiResponse = await routeToAI(model, messages, {
        temperature: 0.7,
        maxTokens: 2000
      });

      // Save user message
      const userMessage = await Message.create({
        userId,
        conversationId: convId,
        role: 'user',
        content: message,
        model,
        actualModelUsed: aiResponse.actualModelUsed || model
      });

      // Save assistant response
      const assistantMessage = await Message.create({
        userId,
        conversationId: convId,
        role: 'assistant',
        content: aiResponse.response,
        model,
        actualModelUsed: aiResponse.actualModelUsed || model,
        tokensUsed: aiResponse.tokensUsed,
        cost: aiResponse.apiCost || 0,
        responseTime: aiResponse.responseTime
      });

      // Update conversation statistics
      conversation.messageCount += 2; // User + Assistant
      conversation.totalTokens += aiResponse.tokensUsed;
      conversation.totalCost = parseFloat(conversation.totalCost) + parseFloat(aiResponse.apiCost || 0);
      await conversation.save();

      // Log usage
      const subscriptionId = req.subscription?._id || null;
      await logUsage(
        userId,
        assistantMessage._id,
        subscriptionId,
        model,
        aiResponse.tokensUsed,
        aiResponse.actualModelUsed || model
      );

      // Update free trial count if applicable
      if (!user.freeTrialUsed) {
        user.freeTrialMessagesUsed += 1;
        await user.save();
      }

      // Broadcast new message via Socket.io
      broadcastMessage(convId, {
        type: 'assistant',
        message: assistantMessage,
        conversationId: convId
      });

      // Response with warning if approaching limit
      const response = {
        success: true,
        message: assistantMessage,
        conversationId: convId,
        conversationTitle: conversation.title,
        tokensUsed: aiResponse.tokensUsed,
        responseTime: aiResponse.responseTime,
        ...(req.warning && { warning: req.warning })
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
);

// Get conversation history
router.get('/conversations', async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { conversationId, limit = 50 } = req.query;

    let whereClause = { userId };
    if (conversationId) {
      whereClause.conversationId = conversationId;
    }

    const messages = await Message.find(whereClause)
      .sort({ createdAt: 1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      messages
    });
  } catch (error) {
    next(error);
  }
});

// Get all conversation IDs (for sidebar)
router.get('/conversations/list', async (req, res, next) => {
  try {
    const userId = req.user._id;

    const messages = await Message.find({ userId })
      .select('conversationId createdAt')
      .sort({ createdAt: -1 })
      .limit(50);

    // Get unique conversation IDs with latest message
    const uniqueConversations = {};
    messages.forEach(msg => {
      const convId = msg.conversationId.toString();
      if (!uniqueConversations[convId] || 
          new Date(msg.createdAt) > new Date(uniqueConversations[convId].createdAt)) {
        uniqueConversations[convId] = {
          conversationId: convId,
          createdAt: msg.createdAt
        };
      }
    });

    res.json({
      success: true,
      conversations: Object.values(uniqueConversations)
    });
  } catch (error) {
    next(error);
  }
});

export default router;
