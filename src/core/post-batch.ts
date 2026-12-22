import type { SourceDocument } from '../github/documents.js';
import { reserveBatch } from '../storage/batch-paths.js';
import { loadManifest, saveManifest, withBatch, type BatchManifest } from '../storage/batch-manifest.js';
import { postId, writePost } from '../storage/post-files.js';
import { draftPost, InsufficientSources, InvalidDraftError } from './post-draft.js';
import { assertRequest, GROQ_MODEL_WINDOW, planTopics, type Generation, type PostRequest, type Topic } from './post-planner.js';
import { prepareContext, redactSecrets, type ContextUse } from './post-context.js';
import { PostProviderError, type PostModel } from './llm/post-provider.js';

interface BatchOptions {
  request: PostRequest;
  documents: SourceDocument[];
  calls?: (ContextUse & { stage: string })[];
}

export interface BatchServices {
  root: string;
  model: PostModel;
  report: (line: string) => void;
  signal?: AbortSignal;
  date?: Date;
  context?: Generation['context'];
}

export interface BatchResult {
  id: string;
  completed: string[];
  pending: string[];
  reason?: string;
}

function generation(services: BatchServices, docs: SourceDocument[]): Generation {
  const model: PostModel = async (prompt, maxTokens) => {
    services.signal?.throwIfAborted();
    try {
      return await services.model(prompt, maxTokens);
    } catch (error) {
      if (error instanceof PostProviderError) throw error;
      throw new Error('Falha na chamada ao provedor.');
    }
  };
  return { model, context: services.context ?? prepareContext(docs), report: services.report, modelWindow: GROQ_MODEL_WINDOW };
}

export async function createBatch(
  services: BatchServices, options: PostRequest, input: SourceDocument[],
  acceptSmaller: (available: number) => Promise<boolean>,
): Promise<BatchResult | undefined> {
  assertRequest(options);
  const documents = input.map((doc) => ({ ...doc, text: redactSecrets(doc.text) }));
  const request = { ...options, notes: redactSecrets(options.notes), focus: redactSecrets(options.focus) };
  const engine = generation(services, documents);
  const calls: NonNullable<BatchOptions['calls']> = [];
  services.signal?.throwIfAborted();
  if (request.quantity === 1) {
    // A valid single post uses just one completion, including topic selection.
    services.report('Gerando ' + postId(1));
    const draft = await draftPost({ ...engine, onContext: (context) => calls.push({ ...context, stage: postId(1) }) }, request, null);
    services.signal?.throwIfAborted();
    const id = await reserveBatch(services.root, services.date);
    await writePost(services.root, id, postId(1), draft);
    await saveManifest(services.root, id, { version: 1, options: { request, calls },
      items: [{ id: postId(1), status: 'completed', payload: null }] });
    services.report('Salvo: ' + id + '/' + postId(1));
    return { id, completed: [postId(1)], pending: [] };
  }
  services.report('Planejando pautas');
  const { topics } = await planTopics({ ...engine, onContext: (context) => calls.push({ ...context, stage: 'plano' }) }, request);
  if (!topics.length) throw new InsufficientSources(0);
  if (topics.length < request.quantity && !await acceptSmaller(topics.length)) return undefined;
  services.signal?.throwIfAborted();
  const id = await reserveBatch(services.root, services.date);
  const manifest: BatchManifest<Topic, BatchOptions> = {
    version: 1, options: { request, documents, calls },
    items: topics.map((payload, index) => ({ id: postId(index + 1), status: 'pending', payload })),
  };
  return withBatch(services.root, id, async () => {
    await saveManifest(services.root, id, manifest);
    return runPending(services, id, manifest, engine);
  });
}

async function runPending(
  services: BatchServices, id: string, manifest: BatchManifest<Topic, BatchOptions>, engine: Generation,
): Promise<BatchResult> {
  const failures: string[] = [];
  for (const item of manifest.items) {
    if (item.status !== 'pending') continue;
    if (services.signal?.aborted) {
      failures.push('Operação cancelada.');
      break;
    }
    try {
      services.report('Gerando ' + item.id);
      const calls = manifest.options.calls ??= [];
      const draft = await draftPost({ ...engine, onContext: (context) => calls.push({ ...context, stage: item.id }) },
        manifest.options.request, item.payload);
      services.signal?.throwIfAborted();
      await writePost(services.root, id, item.id, draft);
      item.status = 'completed';
      await saveManifest(services.root, id, manifest);
      services.report('Salvo: ' + id + '/' + item.id);
    } catch (error) {
      failures.push(item.id + ': ' + (error instanceof Error ? redactSecrets(error.message) : 'falha na geração'));
      await saveManifest(services.root, id, manifest);
      if (!(error instanceof InvalidDraftError) || services.signal?.aborted) break;
    }
  }
  return {
    id, reason: failures.length ? failures.join('\n') : undefined,
    completed: manifest.items.filter((item) => item.status === 'completed').map((item) => item.id),
    pending: manifest.items.filter((item) => item.status === 'pending').map((item) => item.id),
  };
}

export async function resumeBatch(services: BatchServices, id: string): Promise<BatchResult> {
  return withBatch(services.root, id, async () => {
    const plan = await loadManifest<Topic, BatchOptions>(services.root, id);
    if (!plan.items.some((item) => item.status === 'pending')) return {
      id, pending: [], completed: plan.items.filter((item) => item.status === 'completed').map((item) => item.id),
    };
    return runPending(services, id, plan, generation(services, plan.options.documents));
  });
}
