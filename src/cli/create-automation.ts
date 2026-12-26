import { readPreferences } from '../config/preferences.js';
import { createBatch } from '../core/post-batch.js';
import { assertRequest, DEFAULT_HASHTAGS, DEFAULT_QUANTITY, modes, type Mode, type PostRequest } from '../core/post-planner.js';
import { groqPostModel } from '../core/llm/post-provider.js';
import { discoverDocuments, discoveryDefaults } from '../github/documents.js';
import { repositoryName } from '../github/repositories.js';
import { outputRoot } from '../storage/batch-paths.js';

export interface CreateOptions {
  repo?: string[];
  quantidade?: string;
  modo?: string;
  foco?: string;
  hashtags?: string;
  autorizarGroq?: boolean;
  groqFree?: boolean;
}

export async function createAutomated(
  options: CreateOptions,
  report: (line: string) => void,
  signal?: AbortSignal,
  dependencies = { readPreferences, createBatch, groqPostModel, discoverDocuments, outputRoot },
) {
  if (!options.repo?.length) throw new Error('Informe pelo menos um --repo owner/repo.');
  if (!options.autorizarGroq || !options.groqFree) {
    throw new Error('Use --groq-free e --autorizar-groq para habilitar Groq Free e autorizar o envio.');
  }
  const repositories = [...new Set(options.repo.map(repositoryName))];
  const mode = options.modo ?? 'combinação';
  if (!modes.includes(mode as Mode)) throw new Error('Modo inválido. Use apresentação, educativo ou combinação.');
  const { language, audience, tone, length } = await dependencies.readPreferences();
  const request: PostRequest = {
    quantity: Number(options.quantidade ?? DEFAULT_QUANTITY),
    mode: mode as Mode, focus: options.foco ?? '', notes: '',
    preferences: { language, audience, tone, length },
    hashtagMax: Number(options.hashtags ?? DEFAULT_HASHTAGS),
    tokenCap: process.env.POSTLKD_TOKEN_CAP ? Number(process.env.POSTLKD_TOKEN_CAP) : undefined,
  };
  assertRequest(request);
  const maxFiles = Number(process.env.POSTLKD_MAX_FILES || discoveryDefaults.maxFiles);
  const maxBytes = Number(process.env.POSTLKD_MAX_FILE_BYTES || discoveryDefaults.maxBytes);
  signal?.throwIfAborted();
  const documents = await dependencies.discoverDocuments(repositories, { ...discoveryDefaults, maxFiles, maxBytes }, report);
  const result = await dependencies.createBatch({
    root: dependencies.outputRoot(), signal, report,
    model: dependencies.groqPostModel({ free: true, consent: true }),
  }, request, documents, async () => false);
  if (!result) throw new Error('As fontes não sustentam a quantidade solicitada. Reduza --quantidade.');
  return result;
}
