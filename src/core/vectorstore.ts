import { Chroma } from '@langchain/community/vectorstores/chroma';
import { config } from '../config/config.js';
import { embeddings } from './embeddings.js';

// Cria e retorna uma instância da loja de vetores Chroma
// usando os embeddings e a configuração especificada
export function getVectorStore(): Chroma {
  return new Chroma(embeddings, {
    collectionName: config.collectionName,
    url: config.chromaUrl,
  });
}
