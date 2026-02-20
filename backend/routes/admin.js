import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/auth.js';
import { adminLimiter } from '../middleware/rateLimit.js';
import { User } from '../models/User.js';
import { Subscription } from '../models/Subscription.js';
import { UsageLog } from '../models/UsageLog.js';
import { Message } from '../models/Message.js';
import { AdminSettings } from '../models/AdminSettings.js';

const router = express.Router();

// Rate limit + auth + admin
router.use(adminLimiter);
router.use(authenticate);
router.use(requireAdmin);

// Dashboard stats
router.get('/dashboard', async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Active users
    const activeUsers = await User.countDocuments({ isActive: true });
    const inactiveUsers = await User.countDocuments({ isActive: false });

    // Active subscriptions
    const activeSubscriptions = await Subscription.countDocuments({
      status: 'active',
      endDate: { $gte: now }
    });

    // Revenue this month
    const revenueThisMonthResult = await Subscription.aggregate([
      {
        $match: {
          status: 'active',
          createdAt: { $gte: startOfMonth }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    const revenueThisMonth = revenueThisMonthResult[0]?.total || 0;

    // Revenue last month
    const revenueLastMonthResult = await Subscription.aggregate([
      {
        $match: {
          status: 'active',
          createdAt: {
            $gte: startOfLastMonth,
            $lte: endOfLastMonth
          }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    const revenueLastMonth = revenueLastMonthResult[0]?.total || 0;

    // Total messages this month
    const messagesThisMonth = await Message.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    // Average usage per user
    const avgUsage = await UsageLog.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfMonth }
        }
      },
      {
        $group: {
          _id: '$userId',
          messageCount: { $sum: 1 }
        }
      }
    ]);

    const avgMessagesPerUser = avgUsage.length > 0
      ? avgUsage.reduce((sum, u) => sum + u.messageCount, 0) / avgUsage.length
      : 0;

    // API costs this month
    const apiCostsResult = await UsageLog.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfMonth }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$apiCost' }
        }
      }
    ]);
    const apiCostsThisMonth = apiCostsResult[0]?.total || 0;

    res.json({
      success: true,
      stats: {
        users: {
          active: activeUsers,
          inactive: inactiveUsers,
          total: activeUsers + inactiveUsers
        },
        subscriptions: {
          active: activeSubscriptions
        },
        revenue: {
          thisMonth: parseFloat(revenueThisMonth),
          lastMonth: parseFloat(revenueLastMonth),
          change: revenueLastMonth > 0 
            ? ((revenueThisMonth - revenueLastMonth) / revenueLastMonth * 100).toFixed(2)
            : 0
        },
        usage: {
          messagesThisMonth,
          avgMessagesPerUser: Math.round(avgMessagesPerUser * 100) / 100,
          apiCostsThisMonth: parseFloat(apiCostsThisMonth)
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// User management
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 50, search = '', status = 'all' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = {};
    if (search) {
      whereClause.phoneNumber = { $regex: search, $options: 'i' };
    }
    if (status === 'active') {
      whereClause.isActive = true;
    } else if (status === 'inactive') {
      whereClause.isActive = false;
    }

    const count = await User.countDocuments(whereClause);
    const users = await User.find(whereClause)
      .limit(parseInt(limit))
      .skip(offset)
      .sort({ createdAt: -1 })
      .populate('subscriptions');

    res.json({
      success: true,
      users,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users/:userId', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId)
      .populate({
        path: 'subscriptions',
        options: { sort: { createdAt: -1 } }
      })
      .populate({
        path: 'usageLogs',
        options: { limit: 100, sort: { createdAt: -1 } }
      });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:userId', async (req, res, next) => {
  try {
    const { isActive, isAdmin, freeTrialUsed } = req.body;
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    if (isActive !== undefined) user.isActive = isActive;
    if (isAdmin !== undefined) user.isAdmin = isAdmin;
    if (freeTrialUsed !== undefined) user.freeTrialUsed = freeTrialUsed;

    await user.save();

    res.json({
      success: true,
      message: 'Usuario actualizado',
      user
    });
  } catch (error) {
    next(error);
  }
});

// Subscription management
router.get('/subscriptions', async (req, res, next) => {
  try {
    const { page = 1, limit = 50, status = 'all' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = {};
    if (status !== 'all') {
      whereClause.status = status;
    }

    const count = await Subscription.countDocuments(whereClause);
    const subscriptions = await Subscription.find(whereClause)
      .populate('userId', 'phoneNumber')
      .limit(parseInt(limit))
      .skip(offset)
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      subscriptions,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
});

// Settings management
router.get('/settings', async (req, res, next) => {
  try {
    const settings = await AdminSettings.find()
      .sort({ category: 1, key: 1 });

    res.json({
      success: true,
      settings
    });
  } catch (error) {
    next(error);
  }
});

router.post('/settings', async (req, res, next) => {
  try {
    const { key, value, description, category } = req.body;

    const setting = await AdminSettings.findOneAndUpdate(
      { key },
      { key, value, description, category: category || 'general' },
      { upsert: true, new: true }
    );
    const created = !setting.createdAt || setting.createdAt.getTime() === setting.updatedAt.getTime();

    res.json({
      success: true,
      message: created ? 'Configuración creada' : 'Configuración actualizada',
      setting
    });
  } catch (error) {
    next(error);
  }
});

// Financial reports
router.get('/reports/revenue', async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const start = startDate ? new Date(startDate) : new Date(new Date().setMonth(new Date().getMonth() - 1));
    const end = endDate ? new Date(endDate) : new Date();

    const subscriptions = await Subscription.find({
      createdAt: {
        $gte: start,
        $lte: end
      },
      status: 'active'
    })
      .populate('userId', 'phoneNumber');

    const totalRevenue = subscriptions.reduce((sum, sub) => sum + parseFloat(sub.amount), 0);
    const byPlan = subscriptions.reduce((acc, sub) => {
      if (!acc[sub.plan]) {
        acc[sub.plan] = { count: 0, revenue: 0 };
      }
      acc[sub.plan].count++;
      acc[sub.plan].revenue += parseFloat(sub.amount);
      return acc;
    }, {});

    res.json({
      success: true,
      period: { startDate: start, endDate: end },
      totalRevenue,
      byPlan,
      subscriptions
    });
  } catch (error) {
    next(error);
  }
});

export default router;
