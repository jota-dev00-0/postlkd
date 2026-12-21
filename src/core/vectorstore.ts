import { Chroma } from '@langchain/community/vectorstores/chroma';
import { config } from '../config/config.js';
import { embeddings } from './embeddings.js';
import { createHash } from 'node:crypto';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import type { SourceDocument } from '../github/documents.js';

// Cria e retorna uma instância da loja de vetores Chroma
// usando os embeddings e a configuração especificada
export function getVectorStore(collectionName = config.collectionName): Chroma {
  return new Chroma(embeddings, {
    collectionName,
    url: config.chromaUrl,
  });
}

export interface RetrievedSource extends SourceDocument {
  chunk: number;
}

export async function indexSelectedSources(
  documents: readonly SourceDocument[],
  store: Pick<Chroma, 'addDocuments' | 'similaritySearch'> = getVectorStore(config.collectionName + '-posts'),
) {
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 500, chunkOverlap: 75 });
  const chunks = new Map<string, { pageContent: string; metadata: { sourceKey: string } }>();
  const sources = new Map<string, RetrievedSource>();
  for (const doc of documents) {
    const parts = await splitter.splitText(doc.text);
    for (const [i, text] of parts.entries()) {
      const key = createHash('sha256')
        .update(JSON.stringify([doc.repository, doc.revision, doc.path, i, text])).digest('hex');
      chunks.set(key, { pageContent: text, metadata: { sourceKey: key } });
      sources.set(key, { ...doc, chunk: i + 1, text });
    }
  }
  if (chunks.size) await store.addDocuments([...chunks.values()], { ids: [...chunks.keys()] });
  return async (query: string, matches: (document: SourceDocument) => boolean, k = 4): Promise<RetrievedSource[]> => {
    const eligible = [...sources].filter(([, source]) => matches(source)).map(([key]) => key);
    if (!eligible.length) return [];
    const allowed = new Set(eligible);
    const found = await store.similaritySearch(query, k, { sourceKey: { $in: eligible } });
    return found.flatMap(({ metadata }) => {
      const key = metadata.sourceKey as string;
      const source = sources.get(key);
      return source && allowed.has(key) ? [source] : [];
    });
  };
}
