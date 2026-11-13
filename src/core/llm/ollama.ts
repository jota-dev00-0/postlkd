import { ChatOllama } from '@langchain/ollama';
import type { LlmAdapter } from './types.js';

export const ollamaAdapter: LlmAdapter = {
  provider: 'ollama',
  label: 'Ollama (local, gratuito)',
  defaultModel: 'llama3.1',
  requiresApiKey: false,
  freeModels: ['llama3.1', 'llama3.2', 'qwen2.5', 'mistral', 'phi3'],
  create(options, ctx) {
    return new ChatOllama({
      baseUrl: ctx.ollamaBaseUrl,
      model: options.model,
      temperature: options.temperature,
    });
  },
};
