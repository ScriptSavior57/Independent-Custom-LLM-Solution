import OpenAI from 'openai';
import { logger } from '../utils/logger.js';

// Lazy initialization of OpenAI client
let openaiClient = null;

const getOpenAIClient = () => {
  if (!openaiClient && process.env.OPENAI_API_KEY) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      maxRetries: 3,
      timeout: 30000 // 30 seconds
    });
  }
  return openaiClient;
};

// Model pricing (per 1K tokens)
const MODEL_PRICING = {
  'gpt-3.5-turbo': {
    input: 0.0015,
    output: 0.002
  },
  'gpt-4': {
    input: 0.03,
    output: 0.06
  },
  'gpt-4-turbo': {
    input: 0.01,
    output: 0.03
  }
};

/**
 * Chat with OpenAI ChatGPT
 * @param {Array} messages - Array of message objects {role, content}
 * @param {Object} options - Configuration options
 * @param {string} options.model - Model to use (gpt-3.5-turbo, gpt-4)
 * @param {number} options.temperature - Temperature (0-2)
 * @param {number} options.maxTokens - Maximum tokens
 * @param {boolean} options.stream - Enable streaming
 * @returns {Promise<Object>} Response object
 */
export const chatWithChatGPT = async (messages, options = {}) => {
  const {
    model = 'gpt-3.5-turbo',
    temperature = 0.7,
    maxTokens = 2000,
    stream = false
  } = options;

  try {
    const openai = getOpenAIClient();
    if (!openai) {
      throw new Error('OpenAI API key no configurada');
    }

    const startTime = Date.now();

    const completionOptions = {
      model,
      messages: messages.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      })),
      temperature: Math.max(0, Math.min(2, temperature)),
      max_tokens: maxTokens,
      stream
    };

    const completion = await openai.chat.completions.create(completionOptions);

    const responseTime = Date.now() - startTime;

    if (stream) {
      // Handle streaming response
      return {
        success: true,
        stream: completion,
        model,
        responseTime
      };
    }

    const response = completion.choices[0].message.content;
    const usage = completion.usage;
    const tokensUsed = usage.total_tokens;
    const inputTokens = usage.prompt_tokens;
    const outputTokens = usage.completion_tokens;

    // Calculate cost
    const pricing = MODEL_PRICING[model] || MODEL_PRICING['gpt-3.5-turbo'];
    const inputCost = (inputTokens / 1000) * pricing.input;
    const outputCost = (outputTokens / 1000) * pricing.output;
    const totalCost = inputCost + outputCost;

    return {
      success: true,
      response,
      tokensUsed,
      inputTokens,
      outputTokens,
      model: completion.model,
      responseTime,
      apiCost: parseFloat(totalCost.toFixed(6)),
      usage
    };
  } catch (error) {
    logger.error('ChatGPT API error:', {
      error: error.message,
      model,
      code: error.code,
      status: error.status
    });

    // Handle specific error types
    if (error.status === 429) {
      throw new Error('Rate limit alcanzado. Por favor espera un momento.');
    } else if (error.status === 503) {
      throw new Error('Servicio temporalmente no disponible. Intenta nuevamente.');
    } else if (error.code === 'insufficient_quota') {
      throw new Error('Cuota de API insuficiente. Contacta al administrador.');
    } else if (error.code === 'invalid_api_key') {
      throw new Error('API key inválida. Contacta al administrador.');
    }

    throw new Error(`Error con ChatGPT: ${error.message}`);
  }
};

/**
 * Count tokens for OpenAI models (approximate)
 * @param {string} text - Text to count tokens for
 * @param {string} model - Model name
 * @returns {number} Approximate token count
 */
export const countTokens = (text, model = 'gpt-3.5-turbo') => {
  // Simple approximation: ~4 characters per token
  // For production, use tiktoken library for accurate counting
  return Math.ceil(text.length / 4);
};

/**
 * Get available OpenAI models
 * @returns {Array} List of available models
 */
export const getAvailableModels = () => {
  return [
    {
      id: 'gpt-3.5-turbo',
      name: 'GPT-3.5 Turbo',
      description: 'Rápido y eficiente',
      maxTokens: 4096,
      supportsStreaming: true
    },
    {
      id: 'gpt-4',
      name: 'GPT-4',
      description: 'Más potente y preciso',
      maxTokens: 8192,
      supportsStreaming: true
    },
    {
      id: 'gpt-4-turbo',
      name: 'GPT-4 Turbo',
      description: 'Mejor rendimiento',
      maxTokens: 128000,
      supportsStreaming: true
    }
  ];
};

/**
 * Check if OpenAI is configured
 * @returns {boolean}
 */
export const isConfigured = () => {
  return !!process.env.OPENAI_API_KEY;
};
