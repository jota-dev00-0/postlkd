import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, lstat, readFile, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { batchPath, reserveBatch, listBatches } from '../dist/storage/batch-paths.js';
import { listPosts, readPost, writePost } from '../dist/storage/post-files.js';
import { loadManifest, saveManifest, withBatch } from '../dist/storage/batch-manifest.js';
import { deleteBatch, deletePosts } from '../dist/storage/delete-content.js';
import { showHistory } from '../dist/cli/history.js';
import { createBatch, resumeBatch } from '../dist/core/post-batch.js';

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

test('05-arquivos AC 06 prévia da seleção contém Markdown e imagem associados', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await writeFile(join(root, batch, 'content', 'post-01.png'), 'imagem');
  await deletePosts(root, batch, ['post-01'], async (targets) => {
    assert.deepEqual(targets, ['post-01.md', 'post-01.png']);
    assert.match(await readPost(root, batch, 'post-01'), /Título/);
    return false;
  });
});

test('05-arquivos AC 07 exclusão confirmada remove a seleção e mantém vizinhos', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  for (const id of ['post-01', 'post-02', 'post-03']) await writePost(root, batch, id, draft);
  const image = join(root, batch, 'content', 'post-01.png');
  await writeFile(image, 'imagem');
  await deletePosts(root, batch, ['post-01', 'post-03'], async () => true);
  assert.deepEqual(await listPosts(root, batch), ['post-02']);
  await assert.rejects(lstat(image), { code: 'ENOENT' });
});

test('05-arquivos AC 08 exclusão mostra o lote original na confirmação', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  assert.equal(await deleteBatch(root, batch, async (targets) => {
    assert.deepEqual(targets, [batch]);
    assert.ok(await batchPath(root, batch));
    return false;
  }), false);
});

test('05-arquivos AC 09 exclusão remove apenas o lote confirmado', async (t) => {
  const root = await output(t);
  const one = await reserveBatch(root), two = await reserveBatch(root);
  await writePost(root, two, 'post-01', draft);
  await deleteBatch(root, one, async () => true);
  assert.deepEqual(await listBatches(root), [two]);
  assert.match(await readPost(root, two, 'post-01'), /Título/);
});

test('05-arquivos AC 10 cancelar exclusão conserva arquivos', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  const original = await readPost(root, batch, 'post-01');
  assert.equal(await deletePosts(root, batch, ['post-01'], async () => false), false);
  assert.equal(await deleteBatch(root, batch, async () => false), false);
  assert.equal(await readPost(root, batch, 'post-01'), original);
});

test('05-arquivos AC 11 remoção grava estado interno removed sem status editorial', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await saveManifest(root, batch, { version: 1, options: {}, items: [{ id: 'post-01', status: 'completed', payload: {} }] });
  await deletePosts(root, batch, ['post-01'], async () => true);
  const manifest = await loadManifest(root, batch);
  assert.deepEqual(manifest.items, [{ id: 'post-01', status: 'removed', payload: {} }]);
});

const terminal = (answers) => {
  const lines = [];
  return {
    lines, decorations: false,
    ask: async (question) => { lines.push(question); return answers.shift() ?? ''; },
    write: (line) => lines.push(line),
  };
};

test('05-arquivos AC 05 histórico lista lotes, abre lote e exibe o Markdown', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  const cli = terminal(['1', 'post-01']);
  await showHistory(cli, root, false, async () => assert.fail('histórico não deve gerar'));
  assert.match(cli.lines.join('\n'), new RegExp('1\\. ' + batch + '\\n'));
  assert.match(cli.lines.join('\n'), /- post-01/);
  assert.match(cli.lines.join('\n'), /Texto do autor/);
});

test('05-arquivos AC 16 gestão retoma só os itens pendentes no lote original', async (t) => {
  const root = await output(t);
  const doc = { repository: 'org/a', revision: 'r1', path: 'README.md', text: 'CLI lê entradas e produz Markdown' };
  const request = { quantity: 2, mode: 'educativo', notes: '', focus: '', hashtagMax: 5,
    preferences: { language: 'pt-BR', audience: 'dev', tone: 'direto', length: 'curto' } };
  const topics = ['Leitura', 'Escrita'].map((title) => ({ title, angle: title, mode: 'educativo', repository: 'org/a' }));
  const response = { title: 'Relatório', body: 'Gera Markdown', imagePrompt: 'Markdown', hashtags: [], sourceIds: [1],
    evidence: [{ sourceId: 1, quote: 'produz Markdown' }] };
  const services = { root, date: new Date(2026, 11, 21), report: () => {} };
  let calls = 0;
  const partial = await createBatch({ ...services, model: async () => [{ topics }, response, null][calls++] },
    request, [doc], async () => false);
  const edited = join(root, partial.id, 'content', 'post-01.md');
  await writeFile(edited, 'Versão manual.');
  calls = 0;
  const cli = terminal(['1', '3']);
  await showHistory(cli, root, true, async (id) => {
    assert.equal(id, partial.id);
    const result = await resumeBatch({ ...services, model: async (prompt) => {
      calls++;
      assert.match(prompt, /"title":"Escrita"/);
      return response;
    } }, id);
    assert.deepEqual(result.pending, []);
  });
  assert.match(cli.lines.join('\n'), /Pendentes: post-02/);
  assert.equal(calls, 1);
  assert.deepEqual(await listBatches(root), [partial.id]);
  assert.deepEqual(await listPosts(root, partial.id), ['post-01', 'post-02']);
  assert.equal(await readFile(edited, 'utf8'), 'Versão manual.');
});

test('05-arquivos AC 07 não marca uma pauta sem arquivo como removida', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await saveManifest(root, batch, { version: 1, options: {}, items: [
    { id: 'post-01', status: 'completed', payload: {} }, { id: 'post-02', status: 'pending', payload: {} },
  ] });
  await assert.rejects(deletePosts(root, batch, ['post-01', 'post-02'], async () => assert.fail('alvo ausente na prévia')),
    /posts com arquivos/);
  assert.deepEqual((await loadManifest(root, batch)).items.map((item) => item.status), ['completed', 'pending']);
  assert.match(await readPost(root, batch, 'post-01'), /Título/);
});

test('05-arquivos AC 16 trava deixada por processo encerrado não bloqueia retomada', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  const dir = await batchPath(root, batch);
  await writeFile(join(dir, '.working-2147483647-dead'), '');
  assert.equal(await withBatch(root, batch, async () => {
    await assert.rejects(withBatch(root, batch, async () => assert.fail('concorreu com processo ativo')), /em processamento/);
    return 'retomado';
  }), 'retomado');
});

test('05-arquivos AC 06 AC 08 AC 15 terminal mostra a prévia atual e respeita o cancelamento', async (t) => {
  const root = await output(t);
  const batch = await reserveBatch(root);
  await writePost(root, batch, 'post-01', draft);
  await writeFile(join(root, batch, 'content', 'post-01.md'), 'Texto editado.');
  await writeFile(join(root, batch, 'content', 'post-01.png'), 'imagem');
  const posts = terminal(['1', '1', 'post-01', 'NÃO']);
  await showHistory(posts, root, true, async () => assert.fail('não solicitou retomada'));
  assert.match(posts.lines.join('\n'), /post-01\.md\nTexto editado\.\n- post-01\.png/);
  const wholeBatch = terminal(['1', '2', 'NÃO']);
  await showHistory(wholeBatch, root, true, async () => assert.fail('não solicitou retomada'));
  assert.ok(wholeBatch.lines.includes('- ' + batch));
  assert.equal(await readPost(root, batch, 'post-01'), 'Texto editado.');
});

test('05-arquivos AC 05 AC 12 AC 15 histórico mostra lotes, texto atual e itens pendentes', async (t) => {
  const root = await output(t);
  const older = await reserveBatch(root, new Date(2026, 10, 19));
  const recent = await reserveBatch(root, new Date(2026, 11, 21));
  await writePost(root, older, 'post-01', { ...draft, body: 'Conteúdo anterior.' });
  await writePost(root, recent, 'post-01', draft);
  await writePost(root, recent, 'post-02', draft);
  await saveManifest(root, recent, { version: 1, options: {}, items: [
    { id: 'post-01', status: 'completed', payload: {} }, { id: 'post-02', status: 'completed', payload: {} },
    { id: 'post-03', status: 'pending', payload: {} },
  ] });
  await writeFile(join(root, recent, 'content', 'post-02.md'), 'Revisão manual recente.');
  const cli = terminal(['1', 'post-02']);
  await showHistory(cli, root, false, async () => assert.fail('não solicitou nova geração'));
  const transcript = cli.lines.join('\n');
  assert.ok(transcript.includes('1. ' + recent));
  assert.ok(transcript.includes('2. ' + older));
  assert.match(transcript, /- post-01\n- post-02\nPendentes: post-03/);
  assert.match(transcript, /Revisão manual recente/);
  assert.doesNotMatch(transcript, /Conteúdo anterior/);
});

test('05-arquivos AC 13 exclusões recusam alvo fora da raiz pela função pública', async (t) => {
  const root = await output(t), outside = await output(t);
  const batch = await reserveBatch(root);
  const filename = join(outside, 'post-01.md');
  await writeFile(filename, 'preservar');
  await symlink(filename, join(root, batch, 'content', 'post-01.md'));
  await symlink(outside, join(root, 'post-2026-W52-90'));
  const never = async () => assert.fail('alvo inválido não deve chegar à confirmação');
  await assert.rejects(deletePosts(root, batch, ['post-01'], never), /caminho de arquivo inválido/);
  await assert.rejects(deleteBatch(root, 'post-2026-W52-90', never), /fora da raiz/);
  assert.equal(await readFile(filename, 'utf8'), 'preservar');
});
