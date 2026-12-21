import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contextBudget } from '../dist/core/context-budget.js';
import { prepareContext } from '../dist/core/post-context.js';
import { groqNotice, groqPostModel } from '../dist/core/llm/post-provider.js';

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
