import { chatWithChatGPT, getAvailableModels as getOpenAIModels, isConfigured as isOpenAIConfigured } from './openaiService.js';
import { chatWithGemini, getAvailableModels as getGeminiModels, isConfigured as isGeminiConfigured } from './geminiService.js';
import { logger } from '../utils/logger.js';

/**
 * Unified AI Orchestrator
 * Routes requests to appropriate AI service and handles fallbacks
 */

/**
 * Route to specific AI model
 * @param {string} model - Model identifier (chatgpt, gemini, auto)
 * @param {Array} messages - Conversation messages
 * @param {Object} options - Model-specific options
 * @returns {Promise<Object>} AI response
 */
export const routeToAI = async (model, messages, options = {}) => {
  switch (model) {
    case 'chatgpt':
      return await chatWithChatGPT(messages, {
        model: options.gptModel || 'gpt-3.5-turbo',
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        stream: options.stream
      });

    case 'gemini':
      return await chatWithGemini(messages, {
        model: options.geminiModel || 'gemini-pro',
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        safetySettings: options.safetySettings,
        images: options.images
      });

    case 'auto':
      return await chatWithAuto(messages, options);

    default:
      throw new Error(`Modelo no soportado: ${model}`);
  }
};

/**
 * Auto mode: Try both models and return best result
 * @param {Array} messages - Conversation messages
 * @param {Object} options - Options
 * @returns {Promise<Object>} Best response
 */
export const chatWithAuto = async (messages, options = {}) => {
  const availableServices = [];
  
  if (isOpenAIConfigured()) {
    availableServices.push({
      name: 'chatgpt',
      call: () => chatWithChatGPT(messages, {
        model: options.gptModel || 'gpt-3.5-turbo',
        temperature: options.temperature,
        maxTokens: options.maxTokens
      })
    });
  }

  if (isGeminiConfigured()) {
    availableServices.push({
      name: 'gemini',
      call: () => chatWithGemini(messages, {
        model: options.geminiModel || 'gemini-pro',
        temperature: options.temperature,
        maxTokens: options.maxTokens
      })
    });
  }

  if (availableServices.length === 0) {
    throw new Error('Ningún servicio de AI está configurado');
  }

  // Try all available services in parallel
  const results = await Promise.allSettled(
    availableServices.map(service => service.call())
  );

  // Find successful results
  const successfulResults = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successfulResults.push({
        service: availableServices[index].name,
        data: result.value
      });
    } else {
      logger.warn(`Service ${availableServices[index].name} failed:`, result.reason);
    }
  });

  if (successfulResults.length === 0) {
    throw new Error('Todos los servicios de AI fallaron');
  }

  // Determine best result (heuristic: longer, more detailed response)
  let bestResult = successfulResults[0];
  for (const result of successfulResults) {
    if (result.data.response.length > bestResult.data.response.length) {
      bestResult = result;
    }
  }

  return {
    ...bestResult.data,
    actualModelUsed: bestResult.service,
    allResults: successfulResults.reduce((acc, r) => {
      acc[r.service] = r.data;
      return acc;
    }, {})
  };
};

/**
 * Get all available models from all services
 * @returns {Object} Available models grouped by service
 */
export const getAllAvailableModels = () => {
  return {
    chatgpt: isOpenAIConfigured() ? getOpenAIModels() : [],
    gemini: isGeminiConfigured() ? getGeminiModels() : [],
    auto: {
      id: 'auto',
      name: 'Auto (Recomendado)',
      description: 'Selecciona automáticamente el mejor modelo',
      available: isOpenAIConfigured() || isGeminiConfigured()
    }
  };
};

/**
 * Check service availability
 * @returns {Object} Service status
 */
export const checkServiceStatus = () => {
  return {
    chatgpt: {
      configured: isOpenAIConfigured(),
      available: isOpenAIConfigured()
    },
    gemini: {
      configured: isGeminiConfigured(),
      available: isGeminiConfigured()
    }
  };
};

/**
 * Get recommended model based on query type
 * @param {string} query - User query
 * @returns {string} Recommended model
 */
export const getRecommendedModel = (query) => {
  const queryLower = query.toLowerCase();
  
  // Code-related queries -> ChatGPT (better at code)
  if (queryLower.includes('code') || queryLower.includes('programming') || 
      queryLower.includes('function') || queryLower.includes('script')) {
    return 'chatgpt';
  }
  
  // Image-related queries -> Gemini Vision (if available)
  if (queryLower.includes('image') || queryLower.includes('picture') || 
      queryLower.includes('photo') || queryLower.includes('visual')) {
    return isGeminiConfigured() ? 'gemini' : 'chatgpt';
  }
  
  // General queries -> Auto (let system decide)
  return 'auto';
};

export default {
  routeToAI,
  chatWithAuto,
  getAllAvailableModels,
  checkServiceStatus,
  getRecommendedModel
};
