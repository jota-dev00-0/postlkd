import { ChatGroq } from '@langchain/groq';
import type { LlmAdapter } from './types.js';
import { GROQ_MODEL } from '../context-budget.js';

export const groqAdapter: LlmAdapter = {
  provider: 'groq',
  label: 'Groq (free tier)',
  defaultModel: GROQ_MODEL,
  requiresApiKey: true,
  freeModels: [
    GROQ_MODEL,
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
