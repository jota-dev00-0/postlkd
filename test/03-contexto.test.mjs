import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contextBudget } from '../dist/core/context-budget.js';
import { prepareContext } from '../dist/core/post-context.js';
import { groqNotice, groqPostModel } from '../dist/core/llm/post-provider.js';
import { askPostModel } from '../dist/core/post-planner.js';
import { createBatch } from '../dist/core/post-batch.js';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { showBatchResult } from '../dist/cli/create.js';

test('03-contexto AC 01 desconta instruções, preferências, resposta e delimitadores', () => {
  assert.deepEqual(contextBudget({ instruction: 'ABC', answer: 50, cap: 200, providerCap: 120, modelWindow: 110 }),
    { available: 25, conservative: false, answer: 50 });
  assert.throws(() => contextBudget({ instruction: 'preferências demais', answer: 80, cap: 90 }), /Reduza/);
});

test('03-contexto AC 07 sem janela conhecida usa o limite conservador configurado', () => {
  assert.deepEqual(contextBudget({ instruction: '', answer: 50, cap: 100 }),
    { available: 18, conservative: true, answer: 50 });
});

const doc = { repository: 'org/a', revision: 'rev', path: 'README.md', text: 'a'.repeat(400) };
const candidate = { ...doc, text: 'trecho útil', chunk: 2 };
const outsider = { ...candidate, repository: 'org/b', text: 'fora do escopo' };
const sample = [doc, outsider];

test('03-contexto AC 02 direct inclui todo Markdown e funciona sem Chroma até a igualdade', async () => {
  const prepare = prepareContext([doc], async () => { throw new Error('não deve indexar'); });
  const bytes = Buffer.byteLength(JSON.stringify(doc) + '\n');
  for (const available of [bytes, bytes + 1]) {
    assert.deepEqual(JSON.parse((await prepare({ available, query: 'teste' })).context), doc);
  }
});

test('03-contexto AC 03 RAG consulta para plano e pauta e respeita o saldo', async () => {
  const queries = [];
  const context = prepareContext(sample, async () => async (query) => {
    queries.push(query);
    return [candidate, { ...candidate, chunk: 3, text: 'b'.repeat(300) }];
  });
  for (const query of ['plano', 'pauta']) {
    const result = await context({ available: 160, query });
    assert.equal(result.strategy, 'rag');
    assert.ok(Buffer.byteLength(result.context) <= 160);
    assert.deepEqual(result.sources.map((source) => source.chunk), [2]);
  }
  assert.deepEqual(queries, ['plano', 'pauta']);
});

test('03-contexto AC 04 RAG exclui fontes alheias antes e depois da recuperação', async () => {
  const context = prepareContext(sample, async () => async (_query, match) => {
    assert.equal(match(outsider), false);
    return [outsider, candidate];
  });
  const result = await context({ repositories: ['org/a'], available: 150, query: 'pauta' });
  assert.doesNotMatch(result.context, /fora do escopo/);
  assert.deepEqual(result.sources.map((source) => source.repository), ['org/a']);
});

test('03-contexto AC 05 progresso identifica direct e rag', async () => {
  const messages = [];
  const context = prepareContext([doc], async () => async () => [candidate]);
  for (const available of [900, 160]) await context({ available, query: 'pauta', report: (line) => messages.push(line) });
  assert.deepEqual(messages, ['Contexto: direct', 'Contexto: rag']);
});

test('03-contexto AC 06 referências correspondem aos trechos enviados', async () => {
  const context = prepareContext(sample, async () => async () => [candidate, candidate]);
  const result = await context({ available: 150, query: '' });
  assert.deepEqual(result.sources, [{ repository: 'org/a', revision: 'rev', path: 'README.md', chunk: 2 }]);
  assert.equal(JSON.parse(result.context).text, 'trecho útil');
});

test('03-contexto AC 09 indisponibilidade de Chroma resulta em erro legível', async () => {
  const context = prepareContext([doc], async () => { throw new Error('erro interno com cabeçalhos'); });
  await assert.rejects(context({ available: 150, query: '' }), /^Error: Chroma indisponível/);
});

test('03-contexto AC 11 contexto redige credenciais de documentos', async () => {
  const context = prepareContext([{ ...doc, text: 'ghp_tokenFicticio\napi_key = outroSegredo' }]);
  const result = await context({ available: 800, query: '' });
  assert.doesNotMatch(result.context, /tokenFicticio|outroSegredo/);
  assert.match(result.context, /redigido/);
});

test('03-contexto AC 08 erro de contexto informa a recusa sem expor detalhes do provedor', async () => {
  const model = groqPostModel({ free: true, consent: true }, async () => {
    throw Object.assign(new Error('credencial e texto privados'), { code: 'context_length_exceeded' });
  });
  await assert.rejects(model('conteúdo', 100), { message: 'A Groq rejeitou o tamanho do contexto.' });
});

test('03-contexto AC 10 exige consentimento de envio antes da requisição', async () => {
  assert.match(groqNotice, /enviados à Groq.*fora desta máquina/);
  let count = 0;
  const model = groqPostModel({ free: true, consent: false }, async () => { count++; return '{}'; });
  await assert.rejects(model('dados', 100), /confirme o envio/);
  assert.equal(count, 0);
});

const request = { quantity: 2, mode: 'educativo', focus: '', notes: '', hashtagMax: 5, tokenCap: 2800,
  preferences: { language: 'pt-BR', tone: 'direto', audience: 'dev', length: 'curto' } };

test('03-contexto AC 01 AC 07 a montagem real desconta preferências e anuncia limite conservador', async () => {
  const received = [], warnings = [];
  const engine = { report: (line) => warnings.push(line), model: async () => ({}),
    context: async (options) => {
      received.push(options.available);
      return { strategy: 'direct', sources: [], context: '' };
    },
  };
  await askPostModel(engine, request, 'Instrução', 'busca', 512);
  await askPostModel(engine, { ...request, notes: 'a'.repeat(40) }, 'Instrução', 'busca', 512);
  assert.equal(received[0] - received[1], 40);
  assert.equal(warnings.length, 2);
  assert.ok(warnings.every((line) => line.includes('limite conservador')));
});

test('03-contexto AC 02 AC 06 lote em RAG no plano usa documentos completos quando cabem na pauta e registra o envio', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-budget-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const one = { ...doc, text: 'A'.repeat(850) };
  const two = { ...one, repository: 'org/b', text: 'B'.repeat(850) };
  const topics = [
    { title: 'A', mode: 'educativo', angle: 'Texto A', repository: 'org/a' },
    { title: 'B', mode: 'educativo', angle: 'Texto B', repository: 'org/b' },
  ];
  const context = prepareContext([one, two], async () => async () => [
    { ...one, text: 'A'.repeat(20), chunk: 1 }, { ...two, text: 'B'.repeat(20), chunk: 2 },
  ]);
  const prompts = [];
  const result = await createBatch({ root, context, report: () => {}, model: async (prompt) => {
    prompts.push(prompt);
    return prompts.length === 1 ? { topics } : { title: 'Post', body: 'Texto', hashtags: [], imagePrompt: 'Prompt', sourceIds: [1],
      evidence: [{ sourceId: 1, quote: (prompts.length === 2 ? 'A' : 'B').repeat(8) }] };
  } }, request, [one, two], async () => false);
  assert.equal(prompts.length, 3);
  assert.doesNotMatch(prompts[0], /A{850}|B{850}/);
  assert.match(prompts[1], /A{850}/);
  assert.match(prompts[2], /B{850}/);
  const manifest = JSON.parse(await readFile(join(root, result.id, 'plan.json'), 'utf8'));
  assert.deepEqual(manifest.options.calls.map(({ stage, strategy, sources }) =>
    [stage, strategy, sources.map(({ repository, chunk }) => [repository, chunk])]), [
    ['plano', 'rag', [['org/a', 1], ['org/b', 2]]],
    ['post-01', 'direct', [['org/a', undefined]]],
    ['post-02', 'direct', [['org/b', undefined]]],
  ]);
});

test('03-contexto AC 11 documento de configuração redigido chega ao provedor sem a credencial', async () => {
  const markdown = '{"GITHUB_TOKEN":"token-de-exemplo","campo":"ok"}';
  const context = prepareContext([{ ...doc, text: markdown }]);
  const model = groqPostModel({ free: true, consent: true }, async (prompt) => {
    assert.doesNotMatch(prompt, /token-de-exemplo/);
    assert.match(prompt, /redigido/);
    return '{}';
  });
  await askPostModel({ model, context, report: () => {} }, request, 'Instrução', 'busca', 512);
});

test('03-contexto AC 03 AC 05 AC 09 recupera plano e pautas separadamente e preserva o lote se a busca falhar', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-rag-failure-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const a = { ...doc, text: 'A'.repeat(2300) };
  const b = { ...a, repository: 'org/b', text: 'B'.repeat(2300) };
  const snippetA = { ...a, text: 'A valida entrada', chunk: 2 };
  const snippetB = { ...b, text: 'B valida saída', chunk: 3 };
  const calls = [], messages = [], prompts = [];
  const context = prepareContext([a, b], async () => async (query, matches) => {
    calls.push(query);
    if (query === 'Segunda pauta') throw new Error('endpoint Chroma indisponível');
    return [snippetA, snippetB].filter(matches);
  });
  const result = await createBatch({
    root, context, report: (line) => messages.push(line),
    model: async (prompt, maxTokens) => {
      prompts.push(prompt);
      assert.ok(Buffer.byteLength(prompt) + maxTokens + 32 <= request.tokenCap);
      if (prompts.length === 1) return { topics: [
        { title: 'A', mode: 'educativo', angle: 'Primeira pauta', repository: 'org/a' },
        { title: 'B', mode: 'educativo', angle: 'Segunda pauta', repository: 'org/b' },
      ] };
      assert.match(prompt, /A valida entrada/);
      assert.doesNotMatch(prompt, /B valida saída/);
      return { title: 'A', body: 'A valida entrada.', imagePrompt: 'Entrada', hashtags: ['#CLI'], sourceIds: [1],
        evidence: [{ sourceId: 1, quote: 'A valida entrada' }] };
    },
  }, request, [a, b], async () => false);
  showBatchResult({ write: (line) => messages.push(line), decorations: false }, result);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.slice(1), ['Primeira pauta', 'Segunda pauta']);
  assert.equal(prompts.length, 2);
  assert.equal(messages.filter((line) => line === 'Contexto: rag').length, 3);
  assert.match(messages.join('\n'), /post-02: Chroma indisponível.*\nPendentes: post-02/);
  const saved = await readFile(join(root, result.id, 'content', 'post-01.md'), 'utf8');
  assert.match(saved, /org\/a\/blob\/rev\/README\.md\) · trecho 2/);
  assert.doesNotMatch(saved, /org\/b/);
});
