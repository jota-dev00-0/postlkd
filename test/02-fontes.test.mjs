import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicRepository, repositoryName } from '../dist/github/repositories.js';

const pub = { private: false, visibility: 'public', default_branch: 'main' };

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
    [{response: {status: 403, headers: {'x-ratelimit-remaining': '0'}}}, /org\/x:.*cota/],
    [new Error('segredo de rede'), /org\/x:.*falha de rede/],
  ]) {
    await assert.rejects(publicRepository('org/x', async () => {throw error;}), reason);
  }
});

test('02-fontes AC 11 fontes privadas ou sem visibilidade verificável são recusadas', async () => {
  for (const meta of [{ ...pub, private: true }, { default_branch: 'main' }, { ...pub, visibility: 'internal' }]) {
    const calls = [];
    await assert.rejects(publicRepository('org/x', async (path) => {calls.push(path); return meta;}), /fonte indisponível/);
    assert.deepEqual(calls, ['/repos/org/x']);
  }
});
