import type { Draft } from '../storage/post-files.js';
import { askPostModel, type Generation, type PostRequest, type Topic } from './post-planner.js';

export class InsufficientSources extends Error {
  constructor(readonly available: number) {
    super('Fontes sustentam ' + available + ' pauta(s).');
  }
}

export class InvalidDraftError extends Error {}

export async function draftPost(
  engine: Generation, request: PostRequest, topic: Topic | null,
): Promise<Draft> {
  const instruction = 'Redija um post para LinkedIn na língua, tom, público, tamanho e foco solicitados. ' +
    'Distingua explicações gerais de fatos do projeto. Afirme somente funcionalidades, métricas, experiências e resultados sustentados. ' +
    'Não relacione projetos sem evidência e não prometa alcance ou impressões para hashtags. ' +
    'Inclua o prompt copiável para uma imagem coerente com o texto. ' +
    'Responda em JSON: {"title":"...","body":"...","hashtags":["#..."],"imagePrompt":"...","sourceIds":[1],"evidence":[{"sourceId":1,"quote":"trecho literal"}]}. ' +
    'Use a posição da linha começando em 1. Cite um trecho literal de cada fonte usada que sustente os fatos do post. ' +
    'Caso a documentação não sustente a pauta, responda {"insufficient":true}. ' +
    'Pauta: ' + (topic ? JSON.stringify(topic) : 'Escolha uma das fontes e escreva uma pauta sustentada.');
  const answer = request.preferences.length === 'longo' ? 1100 : request.preferences.length === 'curto' ? 640 : 768;
  const repositories = topic ? [topic.repository] : request.allocation &&
    Object.keys(request.allocation).filter((repo) => request.allocation![repo] > 0);
  const { output, sources, context } = await askPostModel(engine, request, instruction, topic?.angle || request.focus || request.mode,
    answer, repositories);
  const parsed = output as (Draft & { sourceIds?: number[]; insufficient?: boolean; evidence?: { sourceId: number; quote: string }[] }) | null;
  if (parsed?.insufficient === true) throw new InsufficientSources(0);
  if (!parsed || typeof parsed.title !== 'string' || typeof parsed.body !== 'string' ||
      typeof parsed.imagePrompt !== 'string' || !parsed.title.trim() || !parsed.body.trim() || !parsed.imagePrompt.trim() ||
      !Array.isArray(parsed.hashtags) || !Array.isArray(parsed.sourceIds) || !parsed.sourceIds.length ||
      !parsed.sourceIds.every((id) => Number.isSafeInteger(id) && id > 0 && id <= sources.length)) {
    throw new InvalidDraftError('A Groq devolveu um rascunho sem os campos ou as fontes válidas.');
  }
  const lines = context.trimEnd().split('\n').map((line) => (JSON.parse(line) as { text: string }).text);
  const quoteIds = new Set<number>();
  for (const evidence of Array.isArray(parsed.evidence) ? parsed.evidence : []) {
    if (evidence && Number.isSafeInteger(evidence.sourceId) && typeof evidence.quote === 'string' &&
        evidence.quote.trim().length >= 8 && lines[evidence.sourceId - 1]?.includes(evidence.quote.trim())) {
      quoteIds.add(evidence.sourceId);
    }
  }
  if (!parsed.sourceIds.every((id) => quoteIds.has(id))) {
    throw new InvalidDraftError('O rascunho não traz um trecho literal válido para cada fonte citada.');
  }
  const hashtags = [...new Set(parsed.hashtags.filter((item) => typeof item === 'string' && /^#[\p{L}\p{N}_]+$/u.test(item)))]
    .slice(0, request.hashtagMax);
  return {
    title: parsed.title.trim().replace(/\s+/g, ' '), body: parsed.body.trim(),
    imagePrompt: parsed.imagePrompt.trim(), hashtags,
    sources: [...new Set(parsed.sourceIds)].map((id) => sources[id - 1]),
  };
}
