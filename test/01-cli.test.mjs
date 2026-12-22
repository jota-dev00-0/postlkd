import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaults, readPreferences, savePreferences } from '../dist/config/preferences.js';
import { menuItems, questionPrompt, runMenu } from '../dist/cli/menu.js';
import { createFromTerminal } from '../dist/cli/create.js';
import { createBatch } from '../dist/core/post-batch.js';
import { NoMarkdownSources } from '../dist/github/documents.js';
import { program } from '../dist/index.js';

test('01-cli binário Postlkd no pacote e lockfile', async () => {
  const metadata = await Promise.all(['package.json', 'package-lock.json']
    .map(async (name) => JSON.parse(await readFile(name, 'utf8'))));
  assert.equal(metadata[0].bin.postlkd, 'dist/index.js');
  assert.deepEqual(metadata[1].packages[''].bin, metadata[0].bin);
  assert.match(await readFile('dist/index.js', 'utf8'), /^#!\/usr\/bin\/env node/);
});

test('01-cli AC 04 recupera escolhas gravadas e não persiste segredos', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'postlkd-prefs-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'preferences.json');
  assert.deepEqual(await readPreferences(path), defaults);
  const selected = { ...defaults, language: 'en', audience: 'managers', tone: 'casual', groqFree: true };
  await savePreferences({ ...selected, secret: 'token-fictício' }, path);
  assert.deepEqual(await readPreferences(path), selected);
  assert.doesNotMatch(await readFile(path, 'utf8'), /token-fictício/);
});

async function useMenu(decorations, answers = ['1', '2', '3', '4', '5', '0']) {
  const lines = [], visited = [];
  await runMenu({ decorations, ask: async () => answers.shift(), write: (line) => lines.push(line) },
    Object.fromEntries(menuItems.map((name) => [name, () => { visited.push(name); }])));
  return { output: lines.join('\n'), visited };
}

test('01-cli AC 01 o menu alcança as cinco opções', async () => {
  const { visited } = await useMenu(false);
  assert.deepEqual(visited, ['Criar', 'Consultar lotes', 'Gerenciar conteúdos', 'Configurações', 'Ajuda']);
});

test('01-cli AC 07 o menu usa cor e caixa em terminal compatível', async () => {
  const { output } = await useMenu(true, ['0']);
  assert.match(output, /\x1b\[36m  ╭─+╮/);
  assert.match(output, /POSTLKD.*content studio/);
});

test('01-cli AC 08 o menu funciona sem cor, com opções curtas', async () => {
  const { output, visited } = await useMenu(false, ['4', '0']);
  assert.doesNotMatch(output, /\x1b|┌/);
  assert.ok(output.split('\n').every((line) => line.length <= 30));
  assert.deepEqual(visited, ['Configurações']);
});

test('01-cli separa visualmente as perguntas das respostas com e sem cor', () => {
  assert.equal(questionPrompt('Escolha: ', false), '\n> Escolha: ');
  assert.equal(questionPrompt('Escolha: ', true), '\n\x1b[36m  ? \x1b[0m\x1b[1mEscolha: \x1b[0m');
});

const form = ['org/a', '1', '2', 'en', 'devs', 'casual', 'curto', 'TypeScript', '4', 's'];
const doc = { repository: 'org/a', revision: 'abc', path: 'README.md', text: 'CLI writes Markdown.' };
const completion = { title: 'A CLI', body: 'A CLI writes Markdown.', imagePrompt: 'A CLI', hashtags: ['#CLI'], sourceIds: [1],
  evidence: [{ sourceId: 1, quote: 'CLI writes Markdown.' }] };
const formTerminal = (answers) => {
  const lines = [], prompts = [];
  return { lines, prompts, decorations: false,
    ask: async (prompt) => { prompts.push(prompt); return answers.shift() ?? ''; },
    write: (line) => lines.push(line) };
};
const dependencies = (root) => ({
  readPreferences: async () => defaults,
  discoverDocuments: async () => [doc],
  createBatch,
  groqPostModel: () => async () => completion,
  outputRoot: () => root,
});

test('01-cli AC 03 assistente revisa entradas efetivas e modo visual', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = formTerminal([...form]);
  const deps = dependencies(root);
  let observed;
  await createFromTerminal(cli, undefined, { ...deps, createBatch: async (services, options, ...rest) => {
    observed = options;
    return createBatch(services, options, ...rest);
  } });
  assert.deepEqual(observed.preferences, { language: 'en', audience: 'devs', tone: 'casual', length: 'curto' });
  assert.equal(observed.focus, 'TypeScript');
  assert.equal(observed.hashtagMax, 4);
  assert.match(cli.lines.join('\n'), /Fontes: org\/a\n1 post\(s\) · educativo · en · curto\nPúblico: devs · Tom: casual\nFoco: TypeScript\nGroq Free · imagem: somente prompt/);
});

test('01-cli AC 05 cancelamento no assistente interrompe antes de buscar ou gerar', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const path = join(root, 'existente.md');
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path, 'conteúdo salvo');
  const cli = formTerminal(['org/a', ':sair']);
  await createFromTerminal(cli, undefined, { ...dependencies(root), discoverDocuments: async () => assert.fail('não deve buscar') });
  assert.match(cli.lines.join('\n'), /Operação cancelada/);
  assert.equal(await readFile(path, 'utf8'), 'conteúdo salvo');
});

test('01-cli AC 06 progresso indica descoberta, direct e salvamento', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = formTerminal([...form]);
  await createFromTerminal(cli, undefined, dependencies(root));
  assert.match(cli.lines.join('\n'), /Buscando Markdown público\.\.\.\nGerando post-01\nContexto: direct\nSalvo:/);
});

test('01-cli AC 09 diagnóstico identifica etapa e redige token', async () => {
  const cli = formTerminal([...form]);
  await createFromTerminal(cli, undefined, { ...dependencies('/unused'),
    discoverDocuments: async () => { throw new Error('cota GitHub, token=segredo123'); } });
  assert.match(cli.lines.join('\n'), /Descoberta: cota GitHub/);
  assert.doesNotMatch(cli.lines.join('\n'), /segredo123/);
});

test('01-cli AC 10 porta de descoberta e modelo são substituíveis separadamente', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = formTerminal([...form]);
  let received = false;
  await createFromTerminal(cli, undefined, { ...dependencies(root),
    discoverDocuments: async (ids) => {
      assert.deepEqual(ids, ['org/a']);
      return [{ ...doc, text: 'Texto simulado específico' }];
    },
    groqPostModel: () => async (prompt) => {
      received = prompt.includes('Texto simulado específico');
      return { ...completion, evidence: [{ sourceId: 1, quote: 'Texto simulado específico' }] };
    },
  });
  assert.ok(received);
  assert.match(cli.lines.join('\n'), /1 post\(s\) salvo\(s\)/);
});

async function invokeCommand(args) {
  const lines = [];
  const write = (line) => lines.push(line);
  for (const command of [program, ...program.commands]) {
    command.exitOverride().configureOutput({ writeOut: write, writeErr: write });
  }
  try {
    await program.parseAsync(args, { from: 'user' });
  } catch (error) {
    assert.equal(error.code, 'commander.helpDisplayed');
  }
  return lines.join('');
}

test('01-cli AC 02 ajuda do binário contém comandos, exemplos e configuração Groq', async () => {
  const help = await invokeCommand(['--help']);
  assert.match(help, /Usage: postlkd/);
  for (const word of ['criar', 'historico', 'gerenciar', 'configurar', 'GROQ_API_KEY', 'Exemplos']) {
    assert.ok(help.includes(word), word);
  }
  assert.match(help, /-h, --help/);
  assert.match(help, /-V, --version/);
  assert.match(help, /postlkd readme owner repo/);
});

test('01-cli AC 11 encaminha readme, ask e providers no binário', async (t) => {
  assert.match(await invokeCommand(['readme', '--help']), /Usage: postlkd readme/);
  assert.match(await invokeCommand(['ask', '--help']), /Usage: postlkd ask/);
  const printed = [];
  t.mock.method(console, 'log', (line) => printed.push(line));
  await invokeCommand(['providers']);
  assert.match(printed.join('\n'), /openai\/gpt-oss-20b/);
});

test('01-cli AC 04 03-contexto AC 10 mostra habilitação salva e exige consentimento após o aviso', async () => {
  const cli = formTerminal([...form.slice(0, -1), 'n']);
  await createFromTerminal(cli, undefined, { ...dependencies('/unused'),
    readPreferences: async () => ({ ...defaults, groqFree: true }),
    discoverDocuments: async () => assert.fail('consentimento negado'),
  });
  assert.match(cli.lines.join('\n'), /Conta Groq Free habilitada nas preferências\.\nOs trechos .*enviados à Groq/);
  assert.match(cli.prompts.at(-1), /^Autoriza o envio à Groq/);
  assert.match(cli.lines.at(-1), /Operação cancelada/);
});

test('04-posts AC 14 CLI oferece outra fonte quando o Markdown é insuficiente', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = formTerminal([...form, 'org/b']);
  const selected = [];
  await createFromTerminal(cli, undefined, { ...dependencies(root), discoverDocuments: async (sources) => {
    selected.push(sources);
    if (sources.length === 1) throw new NoMarkdownSources();
    return [doc];
  } });
  assert.deepEqual(selected, [['org/a'], ['org/a', 'org/b']]);
  assert.match(cli.lines.join('\n'), /Nenhum Markdown elegível/);
  assert.ok(cli.prompts.some((prompt) => prompt.includes('outro repositório público')));
  assert.match(cli.lines.join('\n'), /1 post\(s\) salvo\(s\)/);
});

test('01-cli AC 07 AC 09 progresso formatado e corpo de erro do modelo não é impresso', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-cli-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cli = formTerminal([...form]);
  cli.decorations = true;
  await createFromTerminal(cli, undefined, { ...dependencies(root),
    groqPostModel: () => async () => { throw new Error(doc.text + ' auth=exemplo'); } });
  assert.match(cli.lines.join('\n'), /\x1b\[36m◌\x1b\[0m  Gerando post-01/);
  assert.match(cli.lines.join('\n'), /Geração: Falha na chamada ao provedor/);
  assert.doesNotMatch(cli.lines.join('\n'), /CLI writes Markdown|auth=exemplo/);
});
