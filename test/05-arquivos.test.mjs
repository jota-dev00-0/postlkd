import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, lstat, readFile, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { batchPath, reserveBatch, listBatches } from '../dist/storage/batch-paths.js';

async function output(t) {
  const path = await mkdtemp(join(tmpdir(), 'postlkd-output-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test('05-arquivos AC 04 lotes simultâneos reservam pastas distintas', async (t) => {
  const root = await output(t);
  const date = new Date(2026, 11, 21);
  const ids = await Promise.all([reserveBatch(root, date), reserveBatch(root, date)]);
  assert.deepEqual(ids.toSorted(), ['post-2026-W52', 'post-2026-W52-02']);
  for (const id of ids) assert.ok((await lstat(join(root, id, 'content'))).isDirectory());
  await writeFile(join(root, ids[0], 'content', 'post-01.md'), 'anterior');
  assert.equal(await reserveBatch(root, date), 'post-2026-W52-03');
  assert.equal(await readFile(join(root, ids[0], 'content', 'post-01.md'), 'utf8'), 'anterior');
  assert.equal((await listBatches(root)).length, 3);
});

test('05-arquivos AC 13 caminho fora da raiz por link simbólico é rejeitado', async (t) => {
  const root = await output(t);
  const outside = await output(t);
  await symlink(outside, join(root, 'post-2026-W52'));
  await assert.rejects(batchPath(root, 'post-2026-W52'), /fora da raiz/);
  await assert.rejects(batchPath(root, '../outside'), /Identificador/);
});

test('05-arquivos AC 14 primeiro dia de 2027 pertence à semana ISO 2026-W53', async (t) => {
  assert.equal(await reserveBatch(await output(t), new Date(2027, 0, 1, 23)), 'post-2026-W53');
});
