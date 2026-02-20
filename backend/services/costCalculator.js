import { AdminSettings } from '../models/AdminSettings.js';

// Default values
const DEFAULT_COST_PER_1K_TOKENS = 0.002;
const DEFAULT_MARGIN = 0.30;

export const calculateCost = async (tokensUsed, model) => {
  try {
    // Get settings from database or use defaults
    const costSetting = await AdminSettings.findOne({ where: { key: 'cost_per_1k_tokens' } });
    const marginSetting = await AdminSettings.findOne({ where: { key: 'profit_margin' } });

    const costPer1KTokens = costSetting 
      ? parseFloat(costSetting.value) 
      : DEFAULT_COST_PER_1K_TOKENS;
    
    const margin = marginSetting 
      ? parseFloat(marginSetting.value) 
      : DEFAULT_MARGIN;

    // Calculate API cost
    const apiCost = (tokensUsed / 1000) * costPer1KTokens;

    // Calculate internal cost (API cost + margin)
    // Note: This is for tracking only, users don't pay per message in buffet model
    const internalCost = apiCost * (1 + margin);

    return {
      tokensUsed,
      apiCost: parseFloat(apiCost.toFixed(6)),
      internalCost: parseFloat(internalCost.toFixed(6)),
      margin: parseFloat((margin * 100).toFixed(2)), // Percentage
      costPer1KTokens
    };
  } catch (error) {
    // Fallback to defaults if database query fails
    const apiCost = (tokensUsed / 1000) * DEFAULT_COST_PER_1K_TOKENS;
    const internalCost = apiCost * (1 + DEFAULT_MARGIN);

    return {
      tokensUsed,
      apiCost: parseFloat(apiCost.toFixed(6)),
      internalCost: parseFloat(internalCost.toFixed(6)),
      margin: DEFAULT_MARGIN * 100,
      costPer1KTokens: DEFAULT_COST_PER_1K_TOKENS
    };
  }
};

export const getPlanPricing = () => {
  return {
    basic: {
      name: 'Básico',
      price: 29,
      messages: 500,
      currency: 'USD'
    },
    premium: {
      name: 'Premium',
      price: 59,
      messages: 1500,
      currency: 'USD'
    },
    business: {
      name: 'Empresarial',
      price: 99,
      messages: 'unlimited',
      currency: 'USD'
    }
  };
};
