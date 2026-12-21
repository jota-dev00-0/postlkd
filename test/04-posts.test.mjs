import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_QUANTITY, DEFAULT_HASHTAGS, planTopics } from '../dist/core/post-planner.js';
import { prepareContext } from '../dist/core/post-context.js';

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
