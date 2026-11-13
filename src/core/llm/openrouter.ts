import { ChatOpenAI } from '@langchain/openai';
import type { LlmAdapter } from './types.js';

// OpenRouter expõe modelos gratuitos com o sufixo ":free".
// É compatível com a API da OpenAI, então reaproveitamos o ChatOpenAI.
export const openRouterAdapter: LlmAdapter = {
  provider: 'openrouter',
  label: 'OpenRouter (modelos ":free")',
  defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
  requiresApiKey: true,
  freeModels: [
    'meta-llama/llama-3.3-70b-instruct:free',
    'google/gemma-2-9b-it:free',
    'qwen/qwen-2.5-7b-instruct:free',
  ],
  create(options, ctx) {
    const apiKey = ctx.apiKeys.openrouter;
    if (!apiKey) {
      throw new Error('Defina OPENROUTER_API_KEY no arquivo .env');
    }
    return new ChatOpenAI({
      apiKey,
      model: options.model,
      temperature: options.temperature,
      configuration: { baseURL: ctx.openRouterBaseUrl },
    });
  },
};
