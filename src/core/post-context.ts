import type { SourceDocument } from '../github/documents.js';
import type { indexSelectedSources, RetrievedSource } from './vectorstore.js';
import { estimateTokens } from './context-budget.js';

export type PostSource = Omit<SourceDocument, 'text'> & { chunk?: number };
export type Strategy = 'direct' | 'rag';
export interface ContextUse {
  strategy: Strategy;
  sources: PostSource[];
}
type Search = Awaited<ReturnType<typeof indexSelectedSources>>;

export function redactSecrets(value: string): string {
  const secrets = ['GITHUB_TOKEN', 'GROQ_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY'];
  for (const name of secrets) {
    const secret = process.env[name];
    if (secret) value = value.replaceAll(secret, '[redigido]');
  }
  return value
    .replace(/\b(?:gh[pousr]_[\da-zA-Z]+|github_pat_[\da-zA-Z_]+|gsk_[\da-zA-Z]+)\b/g, '[redigido]')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[redigido]')
    .replace(/("[\w-]*(?:api[_-]?key|secret|token|password|authorization)"\s*:\s*)"(?:\\.|[^"\\])*"/gi, '$1"[redigido]"')
    .replace(/((?:api[_-]?key|secret|token|password)\s*[:=]\s*)(?:"[^"\n]+"|'[^'\n]+'|[^\s,;]+)/gi, '$1[redigido]');
}

function render(doc: SourceDocument | RetrievedSource): string {
  return JSON.stringify(doc) + '\n';
}

export function prepareContext(
  input: readonly SourceDocument[],
  index: (documents: readonly SourceDocument[]) => Promise<Search> =
    async (documents) => (await import('./vectorstore.js')).indexSelectedSources(documents),
) {
  const documents = input.map((doc) => ({ ...doc, text: redactSecrets(doc.text) }));
  let retrieval: Promise<Search> | undefined;
  return async (options: {
    available: number;
    query: string;
    repositories?: readonly string[];
    report?: (line: string) => void;
    estimate?: (text: string) => number;
  }): Promise<{ strategy: Strategy; context: string; sources: PostSource[] }> => {
    const { available, query, repositories, report = () => {}, estimate = estimateTokens } = options;
    const inScope = (doc: PostSource) => !repositories || repositories.includes(doc.repository);
    const candidates = documents.filter(inScope);
    if (!candidates.length) throw new Error('A pauta não tem fontes elegíveis.');
    const direct = candidates.map(render).join('');
    if (estimate(direct) <= available) {
      report('Contexto: direct');
      return { strategy: 'direct', context: direct, sources: candidates.map(({ text: _text, ...source }) => source) };
    }

    report('Contexto: rag');
    let hits: RetrievedSource[];
    try {
      retrieval ??= index(documents);
      hits = await (await retrieval)(redactSecrets(query), inScope);
    } catch {
      throw new Error('Chroma indisponível ou falha na recuperação do contexto.');
    }
    let context = '';
    const sources: PostSource[] = [];
    const seen = new Set<string>();
    for (const hit of hits) {
      if (!inScope(hit)) continue;
      const { text: _text, ...source } = hit;
      const key = JSON.stringify(source);
      const serialized = render(hit);
      if (seen.has(key) || estimate(context + serialized) > available) continue;
      seen.add(key);
      context += serialized;
      sources.push(source);
    }
    if (!sources.length) throw new Error('A recuperação não encontrou trechos pertinentes que caibam no orçamento.');
    return { strategy: 'rag', context, sources };
  };
}
