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
    'Distingua explicações gerais de fatos do projeto. Use a documentação como referência e permita paráfrases e inferências plausíveis. ' +
    'Não relacione projetos sem evidência e não prometa alcance ou impressões para hashtags. ' +
    'Inclua o prompt copiável para uma imagem coerente com o texto. ' +
    'Responda em JSON: {"title":"...","body":"...","hashtags":["#..."],"imagePrompt":"...","sourceIds":[1]}. ' +
    'Em sourceIds, use a posição da linha começando em 1 para indicar os documentos usados como referência. Não é necessária citação literal. ' +
    'Caso não haja referência relevante para a pauta, responda {"insufficient":true}. ' +
    'Pauta: ' + (topic ? JSON.stringify(topic) : 'Escolha uma das fontes e escreva uma pauta sustentada.');
  const answer = request.preferences.length === 'longo' ? 1100 : request.preferences.length === 'curto' ? 640 : 768;
  const repositories = topic ? [topic.repository] : request.allocation &&
    Object.keys(request.allocation).filter((repo) => request.allocation![repo] > 0);
  const { output, sources } = await askPostModel(engine, request, instruction, topic?.angle || request.focus || request.mode,
    answer, repositories);
  const parsed = output as (Draft & { sourceIds?: number[]; insufficient?: boolean }) | null;
  if (parsed?.insufficient === true) throw new InsufficientSources(0);
  if (!parsed || typeof parsed.title !== 'string' || typeof parsed.body !== 'string' ||
      typeof parsed.imagePrompt !== 'string' || !parsed.title.trim() || !parsed.body.trim() || !parsed.imagePrompt.trim() ||
      !Array.isArray(parsed.hashtags) || !Array.isArray(parsed.sourceIds) || !parsed.sourceIds.length ||
      !parsed.sourceIds.every((id) => Number.isSafeInteger(id) && id > 0 && id <= sources.length)) {
    throw new InvalidDraftError('A Groq devolveu um rascunho sem os campos ou as fontes válidas.');
  }
  const hashtags = [...new Set(parsed.hashtags.filter((item) => typeof item === 'string' && /^#[\p{L}\p{N}_]+$/u.test(item)))]
    .slice(0, request.hashtagMax);
  return {
    title: parsed.title.trim().replace(/\s+/g, ' '), body: parsed.body.trim(),
    imagePrompt: parsed.imagePrompt.trim(), hashtags,
    sources: [...new Set(parsed.sourceIds)].map((id) => sources[id - 1]),
  };
}
