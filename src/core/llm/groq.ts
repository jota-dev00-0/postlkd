import { ChatGroq } from '@langchain/groq';
import type { LlmAdapter } from './types.js';

export const groqAdapter: LlmAdapter = {
  provider: 'groq',
  label: 'Groq (free tier)',
  defaultModel: 'llama-3.1-8b-instant',
  requiresApiKey: true,
  freeModels: [
    'llama-3.1-8b-instant',
    'llama-3.3-70b-versatile',
    'gemma2-9b-it',
  ],
  create(options, ctx) {
    const apiKey = ctx.apiKeys.groq;
    if (!apiKey) {
      throw new Error('Defina GROQ_API_KEY no arquivo .env');
    }
    return new ChatGroq({
      apiKey,
      model: options.model,
      temperature: options.temperature,
    });
  },
};
