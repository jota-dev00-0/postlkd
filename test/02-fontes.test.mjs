import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicRepository, repositoryName } from '../dist/github/repositories.js';
import { discoverDocuments } from '../dist/github/documents.js';
import { indexSelectedSources } from '../dist/core/vectorstore.js';
import { defaults } from '../dist/config/preferences.js';
import { createFromTerminal } from '../dist/cli/create.js';
import { createGithubClient } from '../dist/github/client.js';
import { readFile } from 'node:fs/promises';

const pub = { private: false, visibility: 'public', default_branch: 'main' };

test('02-fontes RF-41 GITHUB_TOKEN configura autenticação e está documentado', async () => {
  const token = 'token-local-de-teste';
  const client = createGithubClient(token);
  assert.equal(client.defaults.headers.Authorization, 'Bearer ' + token);
  assert.equal(createGithubClient().defaults.headers.Authorization, undefined);
  assert.match(await readFile('.env.example', 'utf8'), /^GITHUB_TOKEN=$/m);
  assert.match(await readFile('README.md', 'utf8'), /Fine-grained tokens/);
});

test('02-fontes AC 01 interpreta URL e owner/repo e verifica a branch', async () => {
  assert.equal(repositoryName('https://github.com/Org/Project.git/'), 'org/project');
  assert.equal(repositoryName('org/project'), 'org/project');
  assert.throws(() => repositoryName('https://example.org/org/project'), /GitHub/);
  const repo = await publicRepository('org/project', async (path) => {
    assert.equal(path, '/repos/org/project');
    return pub;
  });
  assert.deepEqual(repo, { name: 'org/project', branch: 'main' });
});

test('02-fontes AC 09 erros dizem fonte e categoria sem vazar cabeçalhos', async () => {
  for (const [error, reason] of [
    [{response: {status: 404}}, /org\/x:.*inacessível/],
    [{response: {status: 403, headers: {'x-ratelimit-remaining': '0'}}}, /org\/x:.*limite de requisições/],
    [new Error('segredo de rede'), /org\/x:.*falha de rede/],
  ]) {
    await assert.rejects(publicRepository('org/x', async () => {throw error;}), reason);
  }
});

test('02-fontes limite do GitHub não é confundido com ausência de Markdown', async () => {
  const messages = [];
  await assert.rejects(discoverDocuments(['org/x'], undefined, (line) => messages.push(line),
    async () => { throw { response: { status: 403, headers: { 'x-ratelimit-remaining': '0' } } }; }),
  /busca foi interrompida pelo limite de requisições/);
  assert.match(messages.join('\n'), /configure GITHUB_TOKEN/);
});

const revision = 'a'.repeat(40), tree = 'b'.repeat(40);
const blob = (path, suffix, size = 4) => ({type: 'blob', path, sha: suffix.repeat(40), size});

function github(entries, calls = []) {
  return async (path, raw) => {
    calls.push(path);
    if (path.endsWith('org/x')) return pub;
    if (path.endsWith('/commits/main')) return {sha: revision, commit: {tree: {sha: tree}}};
    if (path.includes('/git/trees/')) return {tree: entries};
    assert.equal(raw, true);
    return 'texto ' + path.at(-1);
  };
}

const limits = {maxFiles: 5, maxBytes: 64, ignored: ['vendor']};

test('02-fontes AC 02 descobre README e Markdown em diretórios sem seleção manual', async () => {
  const docs = await discoverDocuments(['org/x'], limits, () => {},
    github([blob('README.md', 'c'), blob('docs/deep/manual.md', 'd'), blob('script.js', 'e')]));
  assert.deepEqual(docs.map((doc) => doc.path), ['README.md', 'docs/deep/manual.md']);
});

test('02-fontes AC 03 exclui arquivos acima do limite e em diretórios ignorados', async () => {
  const report = [], calls = [];
  const docs = await discoverDocuments(['org/x'], { ...limits, maxFiles: 1 }, (message) => report.push(message), github([
    blob('README.md', 'c'), blob('extra.md', '8'), blob('huge.md', 'd', 65), blob('vendor/third-party.md', 'e'),
  ], calls));
  assert.equal(docs.length, 1);
  assert.equal(calls.filter((path) => path.includes('/git/blobs/')).length, 1);
  assert.match(report.join('\n'), /huge\.md.*limite de bytes\nvendor|huge\.md.*limite de bytes/);
  assert.match(report.join('\n'), /vendor\/third-party\.md.*ignorado/);
  assert.equal(report.filter((line) => line.includes('truncada')).length, 1);
});

test('02-fontes AC 04 limita a quantidade e informa truncamento', async () => {
  const report = [];
  const docs = await discoverDocuments(['org/x'], { ...limits, maxFiles: 1 }, (line) => report.push(line),
    github([blob('first.md', 'c'), blob('second.md', 'd')]));
  assert.deepEqual(docs.map((doc) => doc.path), ['first.md']);
  assert.match(report.join('\n'), /truncada pelo limite de 1/);
});

test('02-fontes AC 05 fornece conteúdo com caminho, repositório e revisão', async () => {
  const docs = await discoverDocuments(['org/x'], limits, () => {}, github([blob('docs/uso.md', 'c')]));
  assert.deepEqual(docs, [{ repository: 'org/x', revision, path: 'docs/uso.md', text: 'texto c' }]);
});

test('02-fontes AC 10 ausência de Markdown elegível impede a geração', async () => {
  const report = [];
  await assert.rejects(discoverDocuments(['org/x'], limits, (line) => report.push(line), github([blob('code.js', 'c')])),
    /Nenhum Markdown elegível/);
  assert.match(report.join('\n'), /org\/x: nenhum Markdown elegível/);
});

function vectorStore() {
  const rows = new Map();
  return {
    rows,
    async addDocuments(documents, { ids }) {
      ids.forEach((id, i) => rows.set(id, documents[i]));
      return ids;
    },
    async similaritySearch(query, k, filter) {
      return [...rows.values()].reverse().filter((row) => filter.sourceKey.$in.includes(row.metadata.sourceKey)).slice(0, k);
    },
  };
}

const source = (repository, revision, path, text) => ({ repository, revision, path, text });
const a = source('org/a', 'rev1', 'README.md', 'origem a');
const b = source('org/b', 'rev1', 'README.md', 'origem b');

test('02-fontes AC 06 filtro limita a busca antes de aplicar k', async () => {
  const retrieve = await indexSelectedSources([a, b], vectorStore());
  assert.deepEqual(await retrieve('origem b', (doc) => doc.repository === 'org/a', 1), [{ ...a, chunk: 1 }]);
});

test('02-fontes AC 07 reindexação mantém as mesmas chaves consultáveis', async () => {
  const store = vectorStore();
  const first = await indexSelectedSources([a], store);
  const next = await indexSelectedSources([a], store);
  assert.equal(store.rows.size, 1);
  assert.deepEqual(await next('origem', () => true), await first('origem', () => true));
});

test('02-fontes AC 08 consulta à nova revisão não inclui conteúdo alterado ou removido', async () => {
  const store = vectorStore();
  const removed = source('org/a', 'rev1', 'removed.md', 'removido');
  await indexSelectedSources([a, removed], store);
  const changed = source('org/a', 'rev2', 'README.md', 'atualizado');
  const retrieve = await indexSelectedSources([changed], store);
  assert.deepEqual(await retrieve('removido', () => true), [{ ...changed, chunk: 1 }]);
});

test('02-fontes AC 01 AC 11 descobre origens públicas distintas e só consulta metadados das privadas', async () => {
  const messages = [], calls = [];
  const docs = await discoverDocuments(['https://github.com/org/x', 'org/private', 'org/y'], limits, (line) => messages.push(line), async (path, raw) => {
    calls.push(path);
    if (path === '/repos/org/private') return { ...pub, private: true };
    if (path === '/repos/org/y') return pub;
    if (path.includes('/org/y/git/blobs/')) return 'outro conteúdo';
    return github([blob('README.md', 'c')])(path, raw);
  });
  assert.deepEqual(docs.map(({ repository, path, text }) => [repository, path, text]),
    [['org/x', 'README.md', 'texto c'], ['org/y', 'README.md', 'outro conteúdo']]);
  assert.deepEqual(calls.filter((path) => path.includes('org/private')), ['/repos/org/private']);
  assert.match(messages.join('\n'), /org\/private: fonte indisponível/);
});

test('02-fontes AC 09 AC 10 motivos chegam ao terminal e não há geração sem documentos', async () => {
  const replies = ['org/missing org/network org/quota org/x', '1', '2', '', '', '', '', '', '', '', 's'];
  const lines = [];
  await createFromTerminal({ decorations: false, ask: async () => replies.shift() ?? '', write: (line) => lines.push(line) },
    undefined, {
      readPreferences: async () => defaults,
      discoverDocuments: (inputs, options, report) => discoverDocuments(inputs, options, report, async (path, raw) => {
        if (path === '/repos/org/missing') throw { response: { status: 404 } };
        if (path === '/repos/org/quota') throw { response: { status: 429 } };
        if (path === '/repos/org/network') throw new Error('Falha local de rede');
        return github([blob('empty.js', 'c')])(path, raw);
      }),
      createBatch: async () => assert.fail('não deve criar lote'),
      outputRoot: () => '/unused',
      groqPostModel: () => assert.fail('não deve enviar documentos'),
    });
  for (const diagnostic of ['org/missing: repositório ou arquivo inacessível',
    'org/quota: limite de requisições da API do GitHub atingido; aguarde a renovação ou configure GITHUB_TOKEN',
    'org/network: falha de rede ou resposta inválida do GitHub', 'org/x: nenhum Markdown elegível.']) {
    assert.ok(lines.includes(diagnostic), diagnostic);
  }
});

test('02-fontes AC 11 fontes privadas ou sem visibilidade verificável são recusadas', async () => {
  for (const meta of [{ ...pub, private: true }, { default_branch: 'main' }, { ...pub, visibility: 'internal' }]) {
    const calls = [];
    await assert.rejects(publicRepository('org/x', async (path) => {calls.push(path); return meta;}), /fonte indisponível/);
    assert.deepEqual(calls, ['/repos/org/x']);
  }
});
