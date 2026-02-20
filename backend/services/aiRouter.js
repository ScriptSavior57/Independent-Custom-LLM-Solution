import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../utils/logger.js';

// Lazy initialization of AI clients
let openaiClient = null;
let genAIClient = null;

const getOpenAIClient = () => {
  if (!openaiClient && process.env.OPENAI_API_KEY) {
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }
  return openaiClient;
};

const getGenAIClient = () => {
  if (!genAIClient && process.env.GOOGLE_AI_API_KEY) {
    genAIClient = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  }
  return genAIClient;
};

export const chatWithChatGPT = async (messages, model = 'gpt-3.5-turbo') => {
  try {
    const openai = getOpenAIClient();
    if (!openai) {
      throw new Error('OpenAI API key no configurada');
    }
    
    const startTime = Date.now();
    
    const completion = await openai.chat.completions.create({
      model,
      messages: messages.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      })),
      temperature: 0.7,
      max_tokens: 2000
    });

    const responseTime = Date.now() - startTime;
    const response = completion.choices[0].message.content;
    const tokensUsed = completion.usage.total_tokens;

    return {
      success: true,
      response,
      tokensUsed,
      model: completion.model,
      responseTime,
      apiCost: (tokensUsed / 1000) * 0.002 // Approximate cost
    };
  } catch (error) {
    logger.error('ChatGPT API error:', error);
    throw new Error(`Error con ChatGPT: ${error.message}`);
  }
};

export const chatWithGemini = async (messages, model = 'gemini-pro') => {
  try {
    const genAI = getGenAIClient();
    if (!genAI) {
      throw new Error('Google AI API key no configurada');
    }
    
    const startTime = Date.now();
    
    const geminiModel = genAI.getGenerativeModel({ model });
    
    // Convert messages to Gemini format
    const conversationHistory = messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const chat = geminiModel.startChat({
      history: conversationHistory.slice(0, -1) // All except last message
    });

    const lastMessage = messages[messages.length - 1].content;
    const result = await chat.sendMessage(lastMessage);
    const response = result.response.text();

    const responseTime = Date.now() - startTime;
    
    // Estimate tokens (Gemini doesn't provide exact count, approximate)
    const tokensUsed = Math.ceil((lastMessage.length + response.length) / 4);

    return {
      success: true,
      response,
      tokensUsed,
      model: model,
      responseTime,
      apiCost: (tokensUsed / 1000) * 0.002 // Approximate cost
    };
  } catch (error) {
    logger.error('Gemini API error:', error);
    throw new Error(`Error con Gemini: ${error.message}`);
  }
};

export const chatWithAuto = async (messages) => {
  try {
    // Send to both models in parallel
    const [chatgptResult, geminiResult] = await Promise.allSettled([
      chatWithChatGPT(messages),
      chatWithGemini(messages)
    ]);

    // Determine which response is better (simple heuristic: longer, more detailed)
    let bestResult = null;
    let bestModel = null;

    if (chatgptResult.status === 'fulfilled') {
      bestResult = chatgptResult.value;
      bestModel = 'chatgpt';
    }

    if (geminiResult.status === 'fulfilled') {
      const geminiResponse = geminiResult.value;
      if (!bestResult || geminiResponse.response.length > bestResult.response.length) {
        bestResult = geminiResponse;
        bestModel = 'gemini';
      }
    }

    if (!bestResult) {
      throw new Error('Ambos modelos fallaron');
    }

    return {
      ...bestResult,
      actualModelUsed: bestModel,
      bothResults: {
        chatgpt: chatgptResult.status === 'fulfilled' ? chatgptResult.value : null,
        gemini: geminiResult.status === 'fulfilled' ? geminiResult.value : null
      }
    };
  } catch (error) {
    logger.error('Auto mode error:', error);
    throw error;
  }
};

export const routeToAI = async (model, messages) => {
  switch (model) {
    case 'chatgpt':
      return await chatWithChatGPT(messages);
    case 'gemini':
      return await chatWithGemini(messages);
    case 'auto':
      return await chatWithAuto(messages);
    default:
      throw new Error(`Modelo no soportado: ${model}`);
  }
};
