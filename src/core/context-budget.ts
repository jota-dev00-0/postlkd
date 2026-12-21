export const DEFAULT_TOKEN_CAP = 4096;
export const GROQ_MODEL = 'openai/gpt-oss-20b';

// A byte-based estimate deliberately leaves room for punctuation and non-English text.
export const estimateTokens = (text: string): number => Buffer.byteLength(text);

export function contextBudget(options: {
  instruction: string;
  answer: number;
  cap?: number;
  modelWindow?: number;
  providerCap?: number;
  estimate?: (text: string) => number;
}): { available: number; conservative: boolean; answer: number } {
  const { instruction, answer, cap = DEFAULT_TOKEN_CAP, modelWindow, providerCap = cap, estimate = estimateTokens } = options;
  if (![answer, cap, providerCap, modelWindow ?? cap].every((num) => Number.isSafeInteger(num) && num > 0)) {
    throw new Error('Orçamento de contexto inválido.');
  }
  // Reserve framing for system/user message delimiters in addition to visible text.
  const available = Math.min(cap, modelWindow ?? cap, providerCap) - estimate(instruction) - answer - 32;
  if (available <= 0) throw new Error('O pedido excede o orçamento. Reduza a quantidade ou o tamanho dos posts.');
  return { available, conservative: modelWindow === undefined, answer };
}
