import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, lstat, readFile, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { batchPath, reserveBatch, listBatches } from '../dist/storage/batch-paths.js';
import { listPosts, readPost, writePost } from '../dist/storage/post-files.js';
import { loadManifest, saveManifest, withBatch } from '../dist/storage/batch-manifest.js';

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

const draft = {
  title: 'Título', body: 'Texto do autor.', hashtags: ['#TypeScript'],
  imagePrompt: 'Ilustração de terminal.', sources: [{ repository: 'org/a', revision: 'rev', path: 'doc.md', chunk: 2 }],
};

test('05-arquivos AC 01 cada rascunho gravado tem arquivo próprio e não sobrescreve', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await writePost(root, batch, 'post-02', { ...draft, title: 'Segundo' });
  await assert.rejects(writePost(root, batch, 'post-01', { ...draft, title: 'Repetido' }), { code: 'EEXIST' });
  assert.match(await readPost(root, batch, 'post-01'), /^# Título/);
  assert.match(await readPost(root, batch, 'post-02'), /^# Segundo/);
});

test('05-arquivos AC 02 Markdown contém texto, hashtags, prompt e fontes', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  assert.equal(await readFile(join(root, batch, 'content', 'post-01.md'), 'utf8'),
    '# Título\n\nTexto do autor.\n\n## Hashtags\n\n#TypeScript\n\n## Prompt de imagem\n\nIlustração de terminal.\n\n## Fontes\n\n- [org/a/doc.md](https://github.com/org/a/blob/rev/doc.md) · trecho 2\n');
});

test('05-arquivos AC 15 reabrir lê a edição atual do Markdown', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await writeFile(join(root, batch, 'content', 'post-01.md'), 'Editado externamente.');
  assert.deepEqual(await listPosts(root, batch), ['post-01']);
  assert.equal(await readPost(root, batch, 'post-01'), 'Editado externamente.');
});

test('05-arquivos AC 12 plano incompleto distingue itens gravados de pendentes após interrupção', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await saveManifest(root, batch, { version: 1, options: {}, items: [
    { id: 'post-01', status: 'pending', payload: {} }, { id: 'post-02', status: 'pending', payload: {} },
  ] });
  await assert.rejects(withBatch(root, batch, async () => {
    await writePost(root, batch, 'post-01', draft);
    throw new Error('interrompido antes de atualizar o plano');
  }), /interrompido/);
  const plan = await withBatch(root, batch, () => loadManifest(root, batch));
  assert.deepEqual(plan.items.map((item) => item.status), ['completed', 'pending']);
  assert.match(await readPost(root, batch, 'post-01'), /Texto do autor/);
});
