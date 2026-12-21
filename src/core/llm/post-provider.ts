import { ChatGroq } from '@langchain/groq';
import { GROQ_MODEL } from '../context-budget.js';
import { redactSecrets } from '../post-context.js';

export const groqNotice = 'Os trechos dos repositórios serão enviados à Groq (GPT OSS 20B) fora desta máquina.';
export type PostModel = (prompt: string, maxTokens: number) => Promise<unknown>;
export class PostProviderError extends Error {}
type Send = (prompt: string, maxTokens: number) => Promise<string>;

async function invokeGroq(prompt: string, maxTokens: number, apiKey: string): Promise<string> {
  const model = new ChatGroq({
    apiKey, model: GROQ_MODEL, maxTokens, temperature: 0,
    reasoningEffort: 'low', maxRetries: 0, timeout: 30_000,
  });
  const result = await model.invoke(prompt, { response_format: { type: 'json_object' } });
  if (typeof result.content !== 'string') throw new Error('Resposta da Groq inválida.');
  return result.content;
}

export function groqPostModel(
  options: { free: boolean; consent: boolean; apiKey?: string },
  send?: Send,
): PostModel {
  const { free, consent, apiKey = process.env.GROQ_API_KEY } = options;
  return async (prompt, maxTokens) => {
    if (!free || !consent) throw new PostProviderError('Habilite Groq Free e confirme o envio à Groq antes de gerar.');
    if (!send && !apiKey?.trim()) throw new PostProviderError('Configure GROQ_API_KEY para a sua conta Groq Free.');
    let content: string;
    try {
      content = await (send ?? ((text, limit) => invokeGroq(text, limit, apiKey!)))(redactSecrets(prompt), maxTokens);
    } catch (error) {
      const details = error as { status?: number; message?: string; code?: string; headers?: { get?: (name: string) => string | null } };
      if (details.status === 429) {
        const delay = details.headers?.get?.('retry-after');
        throw new PostProviderError('Cota Groq Free esgotada.' + (delay && /^\d+$/.test(delay) ? ' Tente em ' + delay + ' s.' : ' Tente mais tarde.'));
      }
      if (details.code === 'context_length_exceeded' || /context.{0,30}(length|exceed|too long)/i.test(details.message ?? '')) {
        throw new PostProviderError('A Groq rejeitou o tamanho do contexto.');
      }
      if (details.status === 401 || details.status === 403) throw new PostProviderError('A Groq recusou a credencial. Revise GROQ_API_KEY.');
      throw new PostProviderError('Falha ao gerar com Groq Free.');
    }
    try {
      return JSON.parse(content) as unknown;
    } catch {
      throw new PostProviderError('A Groq devolveu JSON inválido.');
    }
  };
}
