import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_QUANTITY, DEFAULT_HASHTAGS, planTopics } from '../dist/core/post-planner.js';
import { prepareContext } from '../dist/core/post-context.js';
import { draftPost } from '../dist/core/post-draft.js';
import { groqAdapter } from '../dist/core/llm/groq.js';
import { groqPostModel } from '../dist/core/llm/post-provider.js';

const docA = { repository: 'org/a', revision: 'r1', path: 'README.md', text: 'A valida uma entrada e produz um relatório Markdown.' };
const docB = { ...docA, repository: 'org/b', text: 'B transforma rascunhos em calendários semanais.' };
const request = { quantity: DEFAULT_QUANTITY, mode: 'educativo', focus: 'documentação', notes: '',
  preferences: { language: 'pt-BR', audience: 'devs', tone: 'direto', length: 'curto' }, hashtagMax: DEFAULT_HASHTAGS };
const topic = { title: 'Validar entrada', angle: 'educativo sobre validação', mode: 'educativo', repository: 'org/a' };
const engine = (model, docs = [docA, docB]) => ({ model, context: prepareContext(docs), report: () => {} });

test('04-posts AC 03 plano respeita modalidade configurada', async () => {
  const plan = await planTopics(engine(async (prompt) => {
    assert.match(prompt, /"mode":"educativo"/);
    return { topics: [topic] };
  }), request);
  assert.equal(plan.topics[0].mode, 'educativo');
  await assert.rejects(planTopics(engine(async () => ({ topics: [{ ...topic, mode: 'apresentação' }] })), request), /modalidade/);
});

test('04-posts AC 04 rejeita temas repetidos ou de origem ausente', async () => {
  await assert.rejects(planTopics(engine(async () => ({ topics: [topic, { ...topic, title: ' validar  entrada ' }] })), request), /repetidas/);
  await assert.rejects(planTopics(engine(async () => ({ topics: [{ ...topic, repository: 'org/c' }] })), request), /fonte válida/);
  const plan = await planTopics(engine(async () => ({ topics: [topic, { ...topic, title: 'Gerar relatório', angle: 'formato do relatório' }] })), request);
  assert.deepEqual(plan.topics.map(({ title }) => title), ['Validar entrada', 'Gerar relatório']);
});

test('04-posts AC 05 recebe alocação explícita ou automática por repositório', async () => {
  const topicB = { ...topic, title: 'Organizar semana', repository: 'org/b' };
  const two = { ...request, quantity: 2 };
  const allocation = { 'org/a': 1, 'org/b': 1 };
  for (const selection of [two, { ...two, allocation }]) {
    const result = await planTopics(engine(async (prompt) => {
      if (selection.allocation) assert.match(prompt, /"allocation":\{"org\/a":1,"org\/b":1\}/);
      return { topics: [topic, topicB] };
    }), selection);
    assert.deepEqual(result.topics.map(({ repository }) => repository), ['org/a', 'org/b']);
  }
  await assert.rejects(planTopics(engine(async () => ({ topics: [topic, { ...topic, title: 'Outro' }] })), { ...two, allocation }), /distribuição/);
});

const response = { title: 'Validação', body: 'A valida uma entrada.', hashtags: ['#Dev', '#Node', '#Markdown', '#JS', '#TI', '#CLI'],
  imagePrompt: 'Ilustre uma entrada de terminal sendo validada.', sourceIds: [1] };

test('04-posts AC 06 pauta de um projeto não recebe informações de outro', async () => {
  const draft = await draftPost(engine(async (prompt) => {
    assert.match(prompt, /Não relacione projetos sem evidência/);
    assert.match(prompt, /"repository":"org\/a"/);
    assert.doesNotMatch(prompt, /calendários semanais/);
    return response;
  }), request, topic);
  assert.equal(draft.body, 'A valida uma entrada.');
});

test('04-posts AC 07 envia e aplica idioma, tamanho, foco, público e tom no pedido', async () => {
  const draft = await draftPost(engine(async (prompt, maxTokens) => {
    assert.match(prompt, /"focus":"documentação"/);
    assert.match(prompt, /"preferences":\{"language":"pt-BR","audience":"devs","tone":"direto","length":"curto"\}/);
    assert.equal(maxTokens, 640);
    return response;
  }), request, topic);
  assert.equal(draft.body, response.body);
});

test('04-posts AC 08 limita hashtags no padrão e no tamanho indicado', async () => {
  assert.deepEqual((await draftPost(engine(async () => response), request, topic)).hashtags, response.hashtags.slice(0, 5));
  assert.deepEqual((await draftPost(engine(async () => response), { ...request, hashtagMax: 2 }, topic)).hashtags, ['#Dev', '#Node']);
});

test('04-posts AC 09 instrução ao provedor veta promessas de impressões por hashtag', async () => {
  await draftPost(engine(async (prompt) => {
    assert.match(prompt, /não prometa alcance ou impressões para hashtags/);
    return response;
  }), request, topic);
});

test('04-posts AC 10 devolve prompt copiável associado ao rascunho', async () => {
  const draft = await draftPost(engine(async () => response), request, topic);
  assert.equal(draft.imagePrompt, 'Ilustre uma entrada de terminal sendo validada.');
  await assert.rejects(draftPost(engine(async () => ({ ...response, imagePrompt: '' })), request, topic), /campos/);
});

test('04-posts AC 11 exige evidência e referencia somente fonte entregue', async () => {
  await assert.rejects(draftPost(engine(async (prompt) => {
    assert.match(prompt, /Afirme somente funcionalidades, métricas, experiências e resultados sustentados/);
    return { ...response, sourceIds: [2], body: 'Recurso avulso não documentado.' };
  }), request, topic), /fontes válidas/);
});

test('04-posts AC 12 instrução distingue explicação geral de fato do projeto', async () => {
  const output = { ...response, body: 'No projeto, A valida a entrada. Em geral, validar melhora a qualidade dos dados.' };
  const draft = await draftPost(engine(async (prompt) => {
    assert.match(prompt, /Distingua explicações gerais de fatos do projeto/);
    return output;
  }), request, topic);
  assert.equal(draft.body, output.body);
});

test('04-posts AC 13 preserva repositório, arquivo e referência ao trecho RAG', async () => {
  const draft = await draftPost({
    model: async () => response,
    context: async () => ({ strategy: 'rag', context: 'trecho', sources: [{ repository: 'org/a', revision: 'r1', path: 'README.md', chunk: 3 }] }),
    report: () => {},
  }, request, topic);
  assert.deepEqual(draft.sources, [{ repository: 'org/a', revision: 'r1', path: 'README.md', chunk: 3 }]);
});

test('04-posts AC 18 uma chamada retorna texto, hashtags e prompt juntos', async () => {
  let calls = 0;
  const draft = await draftPost(engine(async () => { calls++; return response; }), request, topic);
  assert.equal(calls, 1);
  assert.equal(draft.body, response.body);
  assert.equal(draft.imagePrompt, response.imagePrompt);
  assert.deepEqual(draft.hashtags, response.hashtags.slice(0, 5));
});

test('04-posts AC 15 impõe Groq Free e não continua após cota esgotada', async () => {
  assert.equal(groqAdapter.defaultModel, 'openai/gpt-oss-20b');
  assert.deepEqual(groqAdapter.freeModels, ['openai/gpt-oss-20b']);
  let calls = 0;
  const send = async (_prompt, maxTokens) => {
    calls++;
    assert.equal(maxTokens, 640);
    throw { status: 429, headers: new Headers({ 'retry-after': '42' }) };
  };
  await assert.rejects(groqPostModel({ free: false, consent: true }, send)('texto', 640), /Habilite Groq Free/);
  assert.equal(calls, 0);
  await assert.rejects(groqPostModel({ free: true, consent: true }, send)('texto', 640), /Tente em 42 s/);
  assert.equal(calls, 1);
});
