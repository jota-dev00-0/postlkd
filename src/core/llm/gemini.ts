import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import type { LlmAdapter } from './types.js';

export const geminiAdapter: LlmAdapter = {
  provider: 'gemini',
  label: 'Google Gemini (free tier via AI Studio)',
  defaultModel: 'gemini-2.0-flash',
  requiresApiKey: true,
  freeModels: [
    'gemini-2.0-flash',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
  ],
  create(options, ctx) {
    const apiKey = ctx.apiKeys.gemini;
    if (!apiKey) {
      throw new Error('Defina GOOGLE_API_KEY no arquivo .env');
    }
    return new ChatGoogleGenerativeAI({
      apiKey,
      model: options.model,
      temperature: options.temperature,
    });
  },
};
