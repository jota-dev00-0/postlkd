import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { getReadme } from './insume.js';
import { getVectorStore } from '../core/vectorstore.js';
import type { Chunk } from '../types/index.js';

// Busca o README, divide em chunks e envia para a loja de vetores
export async function processContent(
  owner: string,
  repo: string,
): Promise<Chunk[]> {
  const readme = await getReadme(owner, repo);

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 75,
  });

  const texts = await splitter.splitText(readme.documentation);

  const chunks: Chunk[] = texts.map((text, index) => ({
    text,
    metadata: { source: `${owner}/${repo} - chunk ${index + 1}` },
  }));

  const vectorStore = getVectorStore();

  await vectorStore.addDocuments(
    chunks.map((chunk) => ({
      pageContent: chunk.text,
      metadata: chunk.metadata,
    })),
  );

  return chunks;
}
