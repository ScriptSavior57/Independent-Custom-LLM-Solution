import express from 'express';
import { body, validationResult, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all conversations for user
router.get('/',
  [
    query('archived').optional().isBoolean(),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('offset').optional().isInt({ min: 0 })
  ],
  async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { archived = false, limit = 50, offset = 0, search } = req.query;

      const whereClause = {
        userId,
        archived: archived === 'true'
      };

      if (search) {
        whereClause.title = {
          $regex: search,
          $options: 'i'
        };
      }

      const count = await Conversation.countDocuments(whereClause);
      const conversations = await Conversation.find(whereClause)
        .select('title modelUsed messageCount totalTokens totalCost archived createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .limit(parseInt(limit))
        .skip(parseInt(offset));

      res.json({
        success: true,
        conversations,
        pagination: {
          total: count,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + conversations.length < count
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get single conversation with messages
router.get('/:conversationId',
  async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { conversationId } = req.params;

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversación no encontrada'
        });
      }

      // Get messages separately since Conversation doesn't have a direct messages reference
      const messages = await Message.find({
        conversationId: conversation._id
      })
        .select('role content model actualModelUsed tokensUsed cost responseTime createdAt')
        .sort({ createdAt: 1 });

      // Convert to plain object and attach messages
      const conversationObj = conversation.toObject();
      conversationObj.messages = messages;

      res.json({
        success: true,
        conversation: conversationObj
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create new conversation
router.post('/',
  [
    body('title').optional().isString().isLength({ max: 255 }),
    body('modelUsed').optional().isIn(['chatgpt', 'gemini', 'auto'])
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

      const userId = req.user._id;
      const { title, modelUsed = 'auto' } = req.body;

      const conversation = await Conversation.create({
        userId,
        title,
        modelUsed
      });

      res.status(201).json({
        success: true,
        conversation
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update conversation (title, archive status)
router.patch('/:conversationId',
  [
    body('title').optional().isString().isLength({ max: 255 }),
    body('archived').optional().isBoolean()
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

      const userId = req.user._id;
      const { conversationId } = req.params;
      const { title, archived } = req.body;

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversación no encontrada'
        });
      }

      if (title !== undefined) {
        conversation.title = title;
      }

      if (archived !== undefined) {
        conversation.archived = archived;
        if (archived) {
          conversation.archivedAt = new Date();
        } else {
          conversation.archivedAt = null;
        }
      }

      await conversation.save();

      res.json({
        success: true,
        conversation
      });
    } catch (error) {
      next(error);
    }
  }
);

// Delete conversation
router.delete('/:conversationId',
  async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { conversationId } = req.params;

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversación no encontrada'
        });
      }

      // Delete all messages in the conversation (cascade)
      await Message.deleteMany({
        conversationId: conversation._id
      });

      // Delete conversation
      await Conversation.findByIdAndDelete(conversation._id);

      res.json({
        success: true,
        message: 'Conversación eliminada exitosamente'
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get conversation statistics
router.get('/:conversationId/stats',
  async (req, res, next) => {
    try {
      const userId = req.user._id;
      const { conversationId } = req.params;

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversación no encontrada'
        });
      }

      // Get message statistics
      const messages = await Message.find({
        conversationId: conversation._id
      })
        .select('tokensUsed cost model');

      const stats = {
        totalMessages: messages.length,
        totalTokens: conversation.totalTokens,
        totalCost: parseFloat(conversation.totalCost),
        averageTokensPerMessage: messages.length > 0
          ? Math.round(conversation.totalTokens / messages.length)
          : 0,
        byModel: messages.reduce((acc, msg) => {
          const model = msg.model;
          if (!acc[model]) {
            acc[model] = { count: 0, tokens: 0, cost: 0 };
          }
          acc[model].count++;
          acc[model].tokens += msg.tokensUsed || 0;
          acc[model].cost += parseFloat(msg.cost || 0);
          return acc;
        }, {})
      };

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
