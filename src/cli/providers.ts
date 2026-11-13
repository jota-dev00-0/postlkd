import { Command } from 'commander';
import { getAdapter, listProviders } from '../core/llm/factory.js';
import { config } from '../config/config.js';

export const providersCommand = new Command('providers')
  .description('List available LLM providers, their free models and requirements')
  .action(async () => {
    console.log(`Provider padrão: ${config.llm.provider}\n`);

    for (const provider of listProviders()) {
      const adapter = await getAdapter(provider);
      const current = provider === config.llm.provider ? ' (padrão)' : '';
      const keyInfo = adapter.requiresApiKey ? 'necessária' : 'não necessária';

      console.log(`- ${provider}${current}: ${adapter.label}`);
      console.log(`  modelo padrão : ${adapter.defaultModel}`);
      console.log(`  modelos grátis: ${adapter.freeModels.join(', ')}`);
      console.log(`  API key       : ${keyInfo}`);
      console.log('');
    }
  })
  .showHelpAfterError('Use --help for more information.');
