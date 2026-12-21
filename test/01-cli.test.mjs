import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaults, readPreferences, savePreferences } from '../dist/config/preferences.js';
import { menuItems, runMenu } from '../dist/cli/menu.js';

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
  assert.match(output, /\x1b\[36m┌─ Postlkd ─┐/);
});

test('01-cli AC 08 o menu funciona sem cor, com opções curtas', async () => {
  const { output, visited } = await useMenu(false, ['4', '0']);
  assert.doesNotMatch(output, /\x1b|┌/);
  assert.ok(output.split('\n').every((line) => line.length <= 30));
  assert.deepEqual(visited, ['Configurações']);
});
