import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

// Cria a cadeia RAG para um chat model arbitrário (provider-agnóstico).
export function buildChain(model: BaseChatModel) {
  const prompt = ChatPromptTemplate.fromMessages([
    [
      'system',
      'Responda à pergunta usando apenas o contexto fornecido. ' +
        'Se a resposta não estiver no contexto, diga que não sabe.',
    ],
    ['human', 'Contexto:\n{context}\n\nPergunta: {question}'],
  ]);

  return prompt.pipe(model).pipe(new StringOutputParser());
}
