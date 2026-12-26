import { config as loadEnv } from 'dotenv';
import { join } from 'node:path';
import { configDirectory } from './paths.js';

// Ambiente do processo tem prioridade sobre .env local e configuração do usuário.
loadEnv({ quiet: true });
loadEnv({ path: join(configDirectory(), '.env'), quiet: true });
import type { LlmProvider } from '../core/llm/types.js';

export interface LlmConfig {
  provider: LlmProvider;
  model: string | undefined;
  temperature: number;
  apiKeys: Partial<Record<LlmProvider, string>>;
  ollamaBaseUrl: string;
  openRouterBaseUrl: string;
}

export interface Config {
  llm: LlmConfig;
  chromaUrl: string;
  collectionName: string;
  githubToken: string | undefined;
}

export const config: Config = {
  llm: {
    provider: (process.env.LLM_PROVIDER as LlmProvider) ?? 'groq',
    model: process.env.LLM_MODEL,
    temperature: Number(process.env.LLM_TEMPERATURE ?? 0),
    apiKeys: {
      groq: process.env.GROQ_API_KEY,
      gemini: process.env.GOOGLE_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
    },
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    openRouterBaseUrl:
      process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
  },
  chromaUrl: process.env.CHROMA_URL ?? 'http://localhost:8000',
  collectionName: process.env.CHROMA_COLLECTION ?? 'first-rag',
  githubToken: process.env.GITHUB_TOKEN,
};
