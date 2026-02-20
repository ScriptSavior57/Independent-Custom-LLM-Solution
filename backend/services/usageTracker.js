import { UsageLog } from '../models/UsageLog.js';
import { Message } from '../models/Message.js';
import { calculateCost } from './costCalculator.js';
import { logger } from '../utils/logger.js';

export const logUsage = async (userId, messageId, subscriptionId, model, tokensUsed, actualModelUsed) => {
  try {
    const costData = await calculateCost(tokensUsed, model);

    const usageLog = await UsageLog.create({
      userId,
      messageId,
      subscriptionId,
      model,
      tokensUsed,
      apiCost: costData.apiCost,
      internalCost: costData.internalCost,
      margin: costData.margin / 100 // Store as decimal
    });

    logger.info(`Usage logged: User ${userId}, Model: ${model}, Tokens: ${tokensUsed}, Cost: $${costData.apiCost}`);

    return usageLog;
  } catch (error) {
    logger.error('Error logging usage:', error);
    throw error;
  }
};

export const getUserUsageStats = async (userId, startDate, endDate) => {
  try {
    const usageLogs = await UsageLog.find({
      userId,
      createdAt: {
        $gte: startDate,
        $lte: endDate
      }
    })
      .populate('messageId', 'content role createdAt');

    const totalTokens = usageLogs.reduce((sum, log) => sum + log.tokensUsed, 0);
    const totalApiCost = usageLogs.reduce((sum, log) => sum + parseFloat(log.apiCost), 0);
    const totalInternalCost = usageLogs.reduce((sum, log) => sum + parseFloat(log.internalCost), 0);
    const messageCount = usageLogs.length;

    const byModel = usageLogs.reduce((acc, log) => {
      if (!acc[log.model]) {
        acc[log.model] = { count: 0, tokens: 0, cost: 0 };
      }
      acc[log.model].count++;
      acc[log.model].tokens += log.tokensUsed;
      acc[log.model].cost += parseFloat(log.apiCost);
      return acc;
    }, {});

    return {
      period: { startDate, endDate },
      totalMessages: messageCount,
      totalTokens,
      totalApiCost: parseFloat(totalApiCost.toFixed(6)),
      totalInternalCost: parseFloat(totalInternalCost.toFixed(6)),
      byModel,
      logs: usageLogs
    };
  } catch (error) {
    logger.error('Error getting usage stats:', error);
    throw error;
  }
};
