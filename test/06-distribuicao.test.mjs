import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { configDirectory, dataDirectory } from '../dist/config/paths.js';
import { outputRoot } from '../dist/storage/batch-paths.js';
import { createAutomated } from '../dist/cli/create-automation.js';
import { packageVersion } from '../dist/config/package-info.js';

test('pacote declara binário, build e versão consistente', async () => {
  const pkg = JSON.parse(await readFile('package.json', 'utf8'));
  const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
  assert.equal(pkg.name, 'postlkd');
  assert.equal(lock.packages[''].name, pkg.name);
  assert.equal(packageVersion, pkg.version);
  assert.equal(pkg.bin.postlkd, 'dist/index.js');
  assert.equal(pkg.scripts.prepack, 'npm run build');
});

test('caminhos XDG e override de saída', () => {
  const keys = ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'POSTLKD_OUTPUT_DIR'];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.XDG_CONFIG_HOME = '/tmp/postlkd-config-test';
    process.env.XDG_DATA_HOME = '/tmp/postlkd-data-test';
    delete process.env.POSTLKD_OUTPUT_DIR;
    assert.equal(configDirectory(), '/tmp/postlkd-config-test/postlkd');
    assert.equal(dataDirectory(), '/tmp/postlkd-data-test/postlkd');
    assert.equal(outputRoot(), '/tmp/postlkd-data-test/postlkd/output');
    process.env.POSTLKD_OUTPUT_DIR = 'custom-output';
    assert.equal(outputRoot(), resolve('custom-output'));
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

test('configuração do usuário funciona fora do projeto e respeita ambiente', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-env-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'config', 'postlkd');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, '.env'), 'GROQ_API_KEY=teste-local\nLLM_PROVIDER=gemini\n');
  const url = new URL('../dist/config/config.js', import.meta.url).href;
  const env = { ...process.env, XDG_CONFIG_HOME: join(root, 'config'), GROQ_API_KEY: 'teste-processo' };
  delete env.LLM_PROVIDER;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { config } from '${url}'; console.log(JSON.stringify([config.llm.provider, config.llm.apiKeys.groq]));`],
  { cwd: root, env, encoding: 'utf8' });
  if (child.error?.code === 'EPERM') return t.skip('Sandbox bloqueia subprocessos Node.');
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), ['gemini', 'teste-processo']);
});

test('automação exige consentimento antes de buscar fontes', async () => {
  const dependencies = { discoverDocuments: async () => assert.fail('não deve buscar') };
  await assert.rejects(createAutomated({ repo: ['org/repo'] }, () => {}, undefined, dependencies), /autorizar-groq/);
});

test('automação usa opções e não aceita redução silenciosa de lote', async () => {
  let request;
  const dependencies = {
    readPreferences: async () => ({ language: 'pt-BR', audience: 'devs', tone: 'formal', length: 'curto' }),
    discoverDocuments: async (repos) => { assert.deepEqual(repos, ['org/repo']); return []; },
    groqPostModel: () => async () => ({}),
    outputRoot: () => '/tmp/unused',
    createBatch: async (_services, options, _docs, accept) => {
      request = options;
      assert.equal(await accept(1), false);
      return undefined;
    },
  };
  await assert.rejects(createAutomated({ repo: ['org/repo', 'org/repo'], quantidade: '2',
    modo: 'educativo', autorizarGroq: true, groqFree: true }, () => {}, undefined, dependencies), /Reduza/);
  assert.equal(request.quantity, 2);
  assert.equal(request.mode, 'educativo');
});

test('CLI sem TTY informa opções exigidas e retorna erro', (t) => {
  const cli = new URL('../dist/index.js', import.meta.url).pathname;
  const child = spawnSync(process.execPath, [cli, 'criar'], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  if (child.error?.code === 'EPERM') return t.skip('Sandbox bloqueia subprocessos Node.');
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.match(child.stderr, /--repo/);
  assert.equal(child.stdout, '');
});
