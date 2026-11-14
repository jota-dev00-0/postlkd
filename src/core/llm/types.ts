import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

// Tipos e interfaces para LLMs (Large Language Models) suportados pelo ghdoc.
export type LlmProvider = 'groq' | 'gemini' | 'ollama' | 'openrouter';

// Interface para opções de configuração de LLM, incluindo provider, modelo e temperatura.
export interface LlmOptions {
  provider: LlmProvider;
  model?: string;
  temperature?: number;
}

// Interface para opções de configuração de LLM resolvidas, incluindo provider, modelo e temperatura.
export interface ResolvedLlmOptions {
  provider: LlmProvider;
  model: string;
  temperature: number;
}

// Interface para contexto de LLM, incluindo chaves de API e URLs base para Ollama e OpenRouter.
export interface LlmContext {
  apiKeys: Partial<Record<LlmProvider, string>>;
  ollamaBaseUrl: string;
  openRouterBaseUrl: string;
}

// Interface para adaptador de LLM, que define a interface para criar instâncias de modelos de linguagem.
export interface LlmAdapter {
  readonly provider: LlmProvider;
  readonly label: string; // Nome amigável do provider, usado em mensagens de erro e logs.
  readonly defaultModel: string; // Modelo padrão do provider, usado quando nenhum modelo é especificado.
  readonly requiresApiKey: boolean; // Indica se o provider requer uma chave de API para funcionar.
  readonly freeModels: readonly string[]; // Lista de modelos gratuitos do provider, usados para validação e seleção de modelos.
  create(options: ResolvedLlmOptions, ctx: LlmContext): BaseChatModel; // Cria uma instância de um modelo de linguagem com base nas opções e contexto fornecidos.
}
