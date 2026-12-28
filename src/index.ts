#!/usr/bin/env node
import { Command } from 'commander';
import { packageVersion } from './config/package-info.js';
import { createAutomated, type CreateOptions } from './cli/create-automation.js';
import { readmeCommand } from './cli/readme.js';
import { askCommand } from './cli/ask.js';
import { providersCommand } from './cli/providers.js';
import { createInterface } from 'node:readline/promises';
import { configure, createFromTerminal, resumeFromTerminal } from './cli/create.js';
import { showHistory } from './cli/history.js';
import { questionPrompt, runMenu, type Terminal } from './cli/menu.js';
import { outputRoot } from './storage/batch-paths.js';
import { redactSecrets } from './core/post-context.js';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

async function terminalSession(action: (terminal: Terminal, signal: AbortSignal) => Promise<void>): Promise<void> {
  if (!process.stdin.isTTY) {
    program.outputHelp();
    return;
  }
  const controller = new AbortController();
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  reader.on('SIGINT', () => controller.abort());
  reader.on('close', () => controller.abort());
  const terminal: Terminal = {
    decorations: !!process.stdout.isTTY && (process.stdout.columns ?? 0) >= 72 &&
      process.env.NO_COLOR === undefined && process.env.TERM !== 'dumb',
    ask: (prompt) => reader.question(questionPrompt(prompt, terminal.decorations), { signal: controller.signal }),
    write: (line) => console.log(line),
  };
  try {
    await action(terminal, controller.signal);
  } catch (error) {
    if (controller.signal.aborted) terminal.write('Operação cancelada.');
    else terminal.write(redactSecrets(error instanceof Error ? error.message : 'Falha inesperada.'));
  } finally {
    reader.close();
  }
}

async function history(terminal: Terminal, signal: AbortSignal, manage: boolean) {
  const root = outputRoot();
  await showHistory(terminal, root, manage, (batch) => resumeFromTerminal(terminal, root, batch, signal));
}

async function menu(terminal: Terminal, signal: AbortSignal) {
  const safely = (action: () => Promise<void>) => async () => {
    try {
      await action();
    } catch (error) {
      if (signal.aborted) throw error;
      terminal.write(redactSecrets(error instanceof Error ? error.message : 'Falha inesperada.'));
    }
  };
  await runMenu(terminal, {
    Criar: safely(() => createFromTerminal(terminal, signal)),
    'Consultar lotes': safely(() => history(terminal, signal, false)),
    'Gerenciar conteúdos': safely(() => history(terminal, signal, true)),
    Configurações: safely(() => configure(terminal)),
    Ajuda: () => program.outputHelp(),
  });
}

export const program = new Command();

program
  .name('postlkd')
  .description('Cria rascunhos Markdown para LinkedIn a partir de repositórios GitHub públicos.')
  .version(packageVersion)
  .addCommand(readmeCommand)
  .addCommand(askCommand)
  .addCommand(providersCommand)
  .addHelpText('after', '\nConfigure GROQ_API_KEY para uma conta Groq Free. O modo rag usa Chroma (docker compose up -d).\n' +
    '\nExemplos:\n  postlkd criar\n  postlkd historico\n  postlkd readme owner repo\n');

program.command('criar').description('Criar um post ou lote semanal')
  .option('--repo <owner/repo>', 'Repositório público; repita para adicionar fontes',
    (value: string, previous: string[]) => [...previous, value], [])
  .option('--quantidade <n>', 'Quantidade de posts')
  .option('--modo <modo>', 'apresentação, educativo ou combinação')
  .option('--foco <texto>', 'Foco editorial')
  .option('--hashtags <n>', 'Máximo de hashtags')
  .option('--groq-free', 'Confirma conta Groq Free')
  .option('--autorizar-groq', 'Autoriza envio das fontes à Groq')
  .action(async (options: CreateOptions) => {
    if (!options.repo?.length && !options.quantidade && !options.modo && !options.foco &&
        !options.hashtags && !options.groqFree && !options.autorizarGroq && process.stdin.isTTY) {
      await terminalSession(createFromTerminal);
      return;
    }
    const controller = new AbortController();
    const cancel = () => controller.abort();
    process.once('SIGINT', cancel);
    try {
      const result = await createAutomated(options, (line) => console.error(redactSecrets(line)), controller.signal);
      console.log(JSON.stringify(result));
      if (result.pending.length || result.reason) process.exitCode = 1;
    } catch (error) {
      console.error(redactSecrets(error instanceof Error ? error.message : 'Falha na geração.'));
      process.exitCode = controller.signal.aborted ? 130 : 1;
    } finally {
      process.removeListener('SIGINT', cancel);
    }
  });
program.command('historico').description('Consultar lotes e abrir Markdown')
  .action(() => terminalSession((terminal, signal) => history(terminal, signal, false)));
program.command('gerenciar').description('Excluir conteúdos ou retomar pendências')
  .action(() => terminalSession((terminal, signal) => history(terminal, signal, true)));
program.command('pasta').description('Mostrar o destino dos documentos gerados')
  .action(() => console.log(outputRoot()));
program.command('configurar').description('Salvar preferências reutilizáveis')
  .action(() => terminalSession(configure));
program.action(() => terminalSession(menu));

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    console.error(redactSecrets(error instanceof Error ? error.message : 'Falha na CLI.'));
    process.exitCode = 1;
  }
}
