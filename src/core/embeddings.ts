import { HuggingFaceTransformersEmbeddings } from '@langchain/community/embeddings/huggingface_transformers';

// Cria uma instância de embeddings usando o modelo "Xenova/all-MiniLM-L6-v2" do Hugging Face Transformers
export const embeddings = new HuggingFaceTransformersEmbeddings({
  model: 'Xenova/all-MiniLM-L6-v2',
});
