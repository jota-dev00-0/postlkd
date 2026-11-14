import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { config } from '../config/config.js';
import { createChatModel } from './llm/factory.js';
import type { LlmOptions } from './llm/types.js';
import { buildChain } from './rag-chain.js';
import { getVectorStore } from './vectorstore.js';

// Cria o recuperador de documentos a partir da loja de vetores, limitando a 4 documentos
const retriever = getVectorStore().asRetriever({ k: 4 });

type Chain = ReturnType<typeof buildChain>;

// Cache de chains por provider/modelo/temperatura para não recriar a cada pergunta
const chainCache = new Map<string, Promise<Chain>>();

// Resolve as opções do LLM, aplicando valores padrão do config caso não sejam fornecidos
function resolveOptions(options?: Partial<LlmOptions>): LlmOptions {
  return {
    provider: options?.provider ?? config.llm.provider,
    model: options?.model ?? config.llm.model,
    temperature: options?.temperature ?? config.llm.temperature,
  };
}


// Cria ou recupera do cache a chain RAG para o provider/modelo/temperatura especificados
function getChain(options: LlmOptions): Promise<Chain> {
  const key = `${options.provider}:${options.model ?? 'default'}:${options.temperature}`;

  let cached = chainCache.get(key);
  if (!cached) {
    cached = createChatModel(options).then(({ model }) => buildChain(model));
    chainCache.set(key, cached);
  }
  return cached;
}

// Busca documentos relevantes, formata o contexto e invoca o modelo de linguagem
export async function answer(
  question: string,
  options?: Partial<LlmOptions>,
): Promise<void> {
  const resolved = resolveOptions(options);

  const docs = await retriever.invoke(question);
  const context = docs
    .map((doc) => `[${doc.metadata.source}]\n${doc.pageContent}`)
    .join('\n\n---\n\n');

  const chain = await getChain(resolved);
  const response = await chain.invoke({ context, question });

  console.log(`\n${response}\n`);
  console.log(`Provider: ${resolved.provider}${resolved.model ? ` (${resolved.model})` : ''}`);
  console.log('Fontes:');
  for (const source of new Set(docs.map((doc) => doc.metadata.source))) {
    console.log(`- ${source}`);
  }
}

// Inicia o chat interativo até o usuário digitar "sair"
export async function runInteractive(
  options?: Partial<LlmOptions>,
): Promise<void> {
  const resolved = resolveOptions(options);
  const rl = createInterface({ input, output });

  console.log(
    `Chat RAG pronto (provider: ${resolved.provider}${resolved.model ? `, modelo: ${resolved.model}` : ''}). Digite "sair" para encerrar.\n`,
  );

  while (true) {
    const userQuestion = (await rl.question('Pergunta: ')).trim();
    if (!userQuestion || userQuestion.toLowerCase() === 'sair') break;
    await answer(userQuestion, resolved);
  }

  rl.close();
}
