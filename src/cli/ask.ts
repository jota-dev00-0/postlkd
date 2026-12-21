import { Command } from 'commander';
import { listProviders } from '../core/llm/factory.js';
import type { LlmOptions, LlmProvider } from '../core/llm/types.js';

interface AskOptions {
  provider?: string;
  model?: string;
}

// Valida o provider informado e monta as opções do LLM
function toLlmOptions(options: AskOptions): Partial<LlmOptions> | undefined {
  if (!options.provider) {
    return { model: options.model };
  }

  const available = listProviders();
  if (!available.includes(options.provider as LlmProvider)) {
    console.error(
      `Provider inválido: "${options.provider}". Disponíveis: ${available.join(', ')}`,
    );
    process.exitCode = 1;
    return undefined;
  }

  return {
    provider: options.provider as LlmProvider,
    model: options.model,
  };
}

export const askCommand = new Command('ask')
  .description('Ask a question based on the indexed README files')
  .argument('[question]', 'question to ask; omit for interactive mode')
  .option(
    '-p, --provider <provider>',
    `LLM provider (${listProviders().join('|')}); defaults to LLM_PROVIDER`,
  )
  .option('-m, --model <model>', 'model name; defaults per provider')
  .action(async (question: string | undefined, options: AskOptions) => {
    const llmOptions = toLlmOptions(options);
    if (!llmOptions) return;
    const { answer, runInteractive } = await import('../core/chat.js');

    if (question) {
      await answer(question, llmOptions);
    } else {
      await runInteractive(llmOptions);
    }
  })
  .showHelpAfterError('Use --help for more information.')
  .addHelpText(
    'after',
    `
        Examples:
            $ postlkd ask "What is the purpose of this repository?"
            $ postlkd ask "How do I install the dependencies?" --provider gemini
            $ postlkd ask
        `,
  );
