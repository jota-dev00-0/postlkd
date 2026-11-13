import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

export type LlmProvider = 'groq' | 'gemini' | 'ollama' | 'openrouter';

export interface LlmOptions {
  provider: LlmProvider;
  model?: string;
  temperature?: number;
}

export interface ResolvedLlmOptions {
  provider: LlmProvider;
  model: string;
  temperature: number;
}

export interface LlmContext {
  apiKeys: Partial<Record<LlmProvider, string>>;
  ollamaBaseUrl: string;
  openRouterBaseUrl: string;
}

export interface LlmAdapter {
  readonly provider: LlmProvider;
  readonly label: string;
  readonly defaultModel: string;
  readonly requiresApiKey: boolean;
  readonly freeModels: readonly string[];
  create(options: ResolvedLlmOptions, ctx: LlmContext): BaseChatModel;
}
