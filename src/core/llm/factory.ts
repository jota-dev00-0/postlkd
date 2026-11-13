import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { config } from '../../config/config.js';
import type {
  LlmAdapter,
  LlmContext,
  LlmOptions,
  LlmProvider,
  ResolvedLlmOptions,
} from './types.js';

// Import dinâmico: só carrega o SDK do provider efetivamente escolhido.
const loaders: Record<LlmProvider, () => Promise<LlmAdapter>> = {
  groq: async () => (await import('./groq.js')).groqAdapter,
  gemini: async () => (await import('./gemini.js')).geminiAdapter,
  ollama: async () => (await import('./ollama.js')).ollamaAdapter,
  openrouter: async () => (await import('./openrouter.js')).openRouterAdapter,
};

export function listProviders(): LlmProvider[] {
  return Object.keys(loaders) as LlmProvider[];
}

export async function getAdapter(provider: LlmProvider): Promise<LlmAdapter> {
  const loader = loaders[provider];
  if (!loader) {
    throw new Error(
      `Provider não suportado: ${provider}. Disponíveis: ${listProviders().join(', ')}`,
    );
  }
  return loader();
}

function getContext(): LlmContext {
  return {
    apiKeys: config.llm.apiKeys,
    ollamaBaseUrl: config.llm.ollamaBaseUrl,
    openRouterBaseUrl: config.llm.openRouterBaseUrl,
  };
}

// Resolve o provider, aplica o modelo padrão e cria o chat model.
export async function createChatModel(
  options: LlmOptions,
): Promise<{ adapter: LlmAdapter; model: BaseChatModel }> {
  const adapter = await getAdapter(options.provider);

  const resolved: ResolvedLlmOptions = {
    provider: adapter.provider,
    model: options.model?.trim() || adapter.defaultModel,
    temperature: options.temperature ?? config.llm.temperature,
  };

  const model = adapter.create(resolved, getContext());
  return { adapter, model };
}
