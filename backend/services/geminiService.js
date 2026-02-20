import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../utils/logger.js';

// Lazy initialization of Gemini client
let genAIClient = null;

const getGenAIClient = () => {
  if (!genAIClient && process.env.GOOGLE_AI_API_KEY) {
    genAIClient = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  }
  return genAIClient;
};

// Model pricing (per 1M tokens)
const MODEL_PRICING = {
  'gemini-pro': {
    input: 0.25,
    output: 0.50
  },
  'gemini-pro-vision': {
    input: 0.25,
    output: 0.50
  }
};

// Default safety settings
const DEFAULT_SAFETY_SETTINGS = [
  {
    category: 'HARM_CATEGORY_HARASSMENT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE'
  },
  {
    category: 'HARM_CATEGORY_HATE_SPEECH',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE'
  },
  {
    category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE'
  },
  {
    category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
    threshold: 'BLOCK_MEDIUM_AND_ABOVE'
  }
];

/**
 * Chat with Google Gemini
 * @param {Array} messages - Array of message objects {role, content}
 * @param {Object} options - Configuration options
 * @param {string} options.model - Model to use (gemini-pro, gemini-pro-vision)
 * @param {number} options.temperature - Temperature (0-1)
 * @param {number} options.maxTokens - Maximum tokens
 * @param {Array} options.safetySettings - Safety settings override
 * @param {Array} options.images - Array of image data for vision model
 * @returns {Promise<Object>} Response object
 */
export const chatWithGemini = async (messages, options = {}) => {
  const {
    model = 'gemini-pro',
    temperature = 0.7,
    maxTokens = 2000,
    safetySettings = DEFAULT_SAFETY_SETTINGS,
    images = []
  } = options;

  try {
    const genAI = getGenAIClient();
    if (!genAI) {
      throw new Error('Google AI API key no configurada');
    }

    const startTime = Date.now();
    const geminiModel = genAI.getGenerativeModel({ 
      model,
      safetySettings,
      generationConfig: {
        temperature: Math.max(0, Math.min(1, temperature)),
        maxOutputTokens: maxTokens
      }
    });

    // Convert messages to Gemini format
    const history = [];
    const lastMessage = messages[messages.length - 1];

    // Build conversation history (all except last message)
    for (let i = 0; i < messages.length - 1; i++) {
      const msg = messages[i];
      history.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }

    // Prepare last message with optional images
    const lastMessageParts = [{ text: lastMessage.content }];
    if (images.length > 0 && model.includes('vision')) {
      images.forEach(img => {
        lastMessageParts.push({
          inlineData: {
            data: img.data,
            mimeType: img.mimeType
          }
        });
      });
    }

    const chat = geminiModel.startChat({
      history: history
    });

    const result = await chat.sendMessage(lastMessageParts);
    const response = result.response.text();

    const responseTime = Date.now() - startTime;

    // Estimate tokens (Gemini doesn't provide exact count)
    // More accurate estimation: ~4 characters per token
    const inputText = messages.map(m => m.content).join(' ');
    const inputTokens = Math.ceil(inputText.length / 4);
    const outputTokens = Math.ceil(response.length / 4);
    const tokensUsed = inputTokens + outputTokens;

    // Calculate cost (per 1M tokens)
    const pricing = MODEL_PRICING[model] || MODEL_PRICING['gemini-pro'];
    const inputCost = (inputTokens / 1000000) * pricing.input;
    const outputCost = (outputTokens / 1000000) * pricing.output;
    const totalCost = inputCost + outputCost;

    return {
      success: true,
      response,
      tokensUsed,
      inputTokens,
      outputTokens,
      model,
      responseTime,
      apiCost: parseFloat(totalCost.toFixed(6))
    };
  } catch (error) {
    logger.error('Gemini API error:', {
      error: error.message,
      model,
      code: error.code
    });

    // Handle specific error types
    if (error.message?.includes('quota')) {
      throw new Error('Cuota de API alcanzada. Intenta más tarde.');
    } else if (error.message?.includes('safety')) {
      throw new Error('El contenido fue bloqueado por configuración de seguridad.');
    } else if (error.message?.includes('API key')) {
      throw new Error('API key inválida. Contacta al administrador.');
    }

    throw new Error(`Error con Gemini: ${error.message}`);
  }
};

/**
 * Count tokens for Gemini (approximate)
 * @param {string} text - Text to count tokens for
 * @returns {number} Approximate token count
 */
export const countTokens = (text) => {
  // Simple approximation: ~4 characters per token
  return Math.ceil(text.length / 4);
};

/**
 * Get available Gemini models
 * @returns {Array} List of available models
 */
export const getAvailableModels = () => {
  return [
    {
      id: 'gemini-pro',
      name: 'Gemini Pro',
      description: 'Modelo de texto avanzado',
      maxTokens: 32768,
      supportsStreaming: true,
      supportsImages: false
    },
    {
      id: 'gemini-pro-vision',
      name: 'Gemini Pro Vision',
      description: 'Modelo multimodal (texto e imágenes)',
      maxTokens: 16384,
      supportsStreaming: true,
      supportsImages: true
    }
  ];
};

/**
 * Check if Gemini is configured
 * @returns {boolean}
 */
export const isConfigured = () => {
  return !!process.env.GOOGLE_AI_API_KEY;
};
