import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_QUANTITY, DEFAULT_HASHTAGS, planTopics } from '../dist/core/post-planner.js';
import { prepareContext } from '../dist/core/post-context.js';
import { draftPost } from '../dist/core/post-draft.js';
import { groqAdapter } from '../dist/core/llm/groq.js';
import { groqPostModel } from '../dist/core/llm/post-provider.js';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createBatch, resumeBatch } from '../dist/core/post-batch.js';
import { listBatches } from '../dist/storage/batch-paths.js';
import { listPosts } from '../dist/storage/post-files.js';
import { showBatchResult } from '../dist/cli/create.js';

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
  const alternateAngle = { ...topic, angle: 'como mostrar um erro de validação' };
  assert.deepEqual((await planTopics(engine(async () => ({ topics: [topic, alternateAngle] })), request))
    .topics.map(({ angle }) => angle), [topic.angle, alternateAngle.angle]);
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
  imagePrompt: 'Ilustre uma entrada de terminal sendo validada.', sourceIds: [1],
  evidence: [{ sourceId: 1, quote: 'A valida uma entrada' }] };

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

test('04-posts AC 11 aceita paráfrase e referencia somente fonte entregue', async () => {
  await assert.rejects(draftPost(engine(async (prompt) => {
    assert.match(prompt, /permita paráfrases e inferências plausíveis/);
    return { ...response, sourceIds: [2], body: 'Recurso avulso não documentado.' };
  }), request, topic), /fontes válidas/);
  const draft = await draftPost(engine(async () => ({
    ...response, body: 'Uma abordagem prática para validar entradas.', evidence: undefined,
  })), request, topic);
  assert.equal(draft.body, 'Uma abordagem prática para validar entradas.');
  assert.equal(draft.sources[0].path, 'README.md');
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
    context: async () => ({ strategy: 'rag', context: JSON.stringify(docA), sources: [{ repository: 'org/a', revision: 'r1', path: 'README.md', chunk: 3 }] }),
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

async function batchServices(t, model) {
  const root = await mkdtemp(join(tmpdir(), 'postlkd-drafts-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, model, report: () => {}, date: new Date(2026, 11, 21) };
}

const topics = ['Validar', 'Ler', 'Formatar', 'Documentar', 'Revisar'].map((title) => ({ ...topic, title }));

test('04-posts AC 01 lote padrão salva cinco posts com seis chamadas', async (t) => {
  let calls = 0;
  const service = await batchServices(t, async () => calls++ === 0 ? { topics } : { ...response, title: topics[calls - 2].title });
  const result = await createBatch(service, request, [docA], async () => false);
  assert.equal(calls, 6);
  assert.deepEqual(result.completed, ['post-01', 'post-02', 'post-03', 'post-04', 'post-05']);
  for (const [index, id] of result.completed.entries()) {
    assert.match(await readFile(join(service.root, result.id, 'content', id + '.md'), 'utf8'), new RegExp('^# ' + topics[index].title));
  }
});

test('04-posts AC 02 lote de quantidade personalizada mantém a quantidade solicitada', async (t) => {
  let calls = 0;
  const service = await batchServices(t, async () => calls++ === 0 ? { topics: topics.slice(0, 2) } : response);
  const result = await createBatch(service, { ...request, quantity: 2 }, [docA], async () => false);
  assert.deepEqual(await listPosts(service.root, result.id), ['post-01', 'post-02']);
});

test('04-posts AC 14 critérios de insuficiência oferecem confirmação antes de gravar menos', async (t) => {
  let calls = 0;
  const service = await batchServices(t, async () => { calls++; return { topics: [topic] }; });
  const result = await createBatch(service, request, [docA], async (available) => {
    assert.equal(available, 1);
    return false;
  });
  assert.equal(result, undefined);
  assert.equal(calls, 1);
  assert.deepEqual(await listBatches(service.root), []);
});

test('04-posts AC 16 falha parcial informa pendência e preserva edição na retomada', async (t) => {
  let calls = 0;
  const service = await batchServices(t, async () => [ { topics: topics.slice(0, 2) }, response, { broken: true } ][calls++]);
  const first = await createBatch(service, { ...request, quantity: 2 }, [docA], async () => false);
  assert.deepEqual(first.completed, ['post-01']);
  assert.deepEqual(first.pending, ['post-02']);
  assert.match(first.reason, /^post-02:.*campos/);
  const edited = join(service.root, first.id, 'content', 'post-01.md');
  await writeFile(edited, 'Edição do autor.');
  const result = await resumeBatch({ ...service, date: new Date(2027, 0, 10), model: async (prompt) => {
    assert.match(prompt, /"title":"Ler"/);
    return response;
  } }, first.id);
  assert.equal(result.id, first.id);
  assert.deepEqual(result.pending, []);
  assert.deepEqual(result.completed, ['post-01', 'post-02']);
  assert.equal(await readFile(edited, 'utf8'), 'Edição do autor.');
});

test('04-posts AC 16 rascunho recusado não impede validar os posts seguintes', async (t) => {
  const planned = [topic, { ...topic, title: 'Segundo' }, { ...topic, title: 'Terceiro' }];
  let calls = 0;
  const service = await batchServices(t, async () => [
    { topics: planned },
    { ...response, sourceIds: [] },
    response,
    response,
  ][calls++]);
  const first = await createBatch(service, { ...request, quantity: 3 }, [docA], async () => false);
  assert.equal(calls, 4);
  assert.deepEqual(first.completed, ['post-02', 'post-03']);
  assert.deepEqual(first.pending, ['post-01']);
  assert.match(first.reason, /^post-01:.*fontes válidas/);
  assert.deepEqual(await listPosts(service.root, first.id), ['post-02', 'post-03']);

  const resumed = await resumeBatch({ ...service, model: async () => response }, first.id);
  assert.deepEqual(resumed.completed, ['post-01', 'post-02', 'post-03']);
  assert.deepEqual(resumed.pending, []);
  assert.deepEqual(await listPosts(service.root, first.id), ['post-01', 'post-02', 'post-03']);
});

test('04-posts AC 17 post avulso completo com exatamente uma chamada', async (t) => {
  let calls = 0;
  const service = await batchServices(t, async (prompt) => {
    calls++;
    assert.match(prompt, /Escolha uma das fontes/);
    return response;
  });
  const result = await createBatch(service, { ...request, quantity: 1 }, [docA], async () => false);
  assert.equal(calls, 1);
  assert.deepEqual(result.completed, ['post-01']);
});

test('04-posts AC 19 salva prompt visual via geração textual sem credencial de imagem', async (t) => {
  const service = await batchServices(t, async () => response);
  const result = await createBatch(service, { ...request, quantity: 1 }, [docA], async () => false);
  const saved = await readFile(join(service.root, result.id, 'content', 'post-01.md'), 'utf8');
  assert.ok(saved.includes('## Prompt de imagem\n\n' + response.imagePrompt));
});

test('04-posts AC 03 em combinação exige ao menos duas modalidades em vários posts', async () => {
  const selection = { ...request, mode: 'combinação' };
  const second = { ...topic, title: 'Relatório' };
  await assert.rejects(planTopics(engine(async () => ({ topics: [topic, second] })), selection), /apresentação e conteúdo educativo/);
  const mixed = await planTopics(engine(async () => ({ topics: [topic, { ...second, mode: 'apresentação' }] })), selection);
  assert.deepEqual(mixed.topics.map((item) => item.mode), ['educativo', 'apresentação']);
});

test('04-posts AC 05 avulso com distribuição manual usa só o repositório designado', async (t) => {
  const service = await batchServices(t, async (prompt) => {
    assert.doesNotMatch(prompt, /A valida uma entrada/);
    assert.match(prompt, /calendários semanais/);
    return { ...response, body: 'B transforma rascunhos em calendários semanais.', evidence: [{ sourceId: 1, quote: 'ransforma rascunhos em calendários' }] };
  });
  const result = await createBatch(service, { ...request, quantity: 1, allocation: { 'org/a': 0, 'org/b': 1 } },
    [docA, docB], async () => false);
  const saved = await readFile(join(service.root, result.id, 'content', 'post-01.md'), 'utf8');
  assert.match(saved, /org\/b\/blob\/r1\/README\.md/);
  assert.doesNotMatch(saved, /org\/a\/blob/);
});

test('04-posts AC 16 o segundo envio encontra o primeiro Markdown e cota esgotada deixa a pauta pendente', async (t) => {
  let calls = 0, original;
  const service = await batchServices(t, groqPostModel({ free: true, consent: true }, async () => {
    calls++;
    if (calls === 1) return JSON.stringify({ topics: topics.slice(0, 2) });
    if (calls === 2) return JSON.stringify(response);
    const [id] = await listBatches(service.root);
    original = await readFile(join(service.root, id, 'content', 'post-01.md'), 'utf8');
    assert.ok(original.includes(response.body));
    throw { status: 429 };
  }));
  const result = await createBatch(service, { ...request, quantity: 2 }, [docA], async () => false);
  const messages = [];
  showBatchResult({ write: (line) => messages.push(line), decorations: false }, result);
  assert.match(messages.join('\n'), /post-02: Cota Groq Free esgotada\. Tente mais tarde\.\nPendentes: post-02/);
  assert.equal(await readFile(join(service.root, result.id, 'content', 'post-01.md'), 'utf8'), original);
  assert.deepEqual(await listPosts(service.root, result.id), ['post-01']);
});
