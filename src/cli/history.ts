import { listBatches } from '../storage/batch-paths.js';
import { listPosts, readPost } from '../storage/post-files.js';
import { deleteBatch, deletePosts } from '../storage/delete-content.js';
import { loadManifest } from '../storage/batch-manifest.js';
import { heading, type Terminal } from './menu.js';

export async function showHistory(
  terminal: Terminal, root: string, manage: boolean, resume: (batch: string) => Promise<void>,
): Promise<void> {
  heading(terminal, manage ? 'Gerenciar conteúdos' : 'Consultar lotes');
  const batches = await listBatches(root);
  if (!batches.length) {
    terminal.write('Nenhum lote salvo.');
    return;
  }
  batches.forEach((batch, i) => terminal.write((i + 1) + '. ' + batch));
  const batchesIndex = (await terminal.ask('Número do lote ou Enter para voltar: ')).trim();
  if (!batchesIndex) return;
  const batch = batches[Number(batchesIndex) - 1];
  if (!batch) throw new Error('Escolha um lote da lista.');

  terminal.write(batch);
  const posts = await listPosts(root, batch);
  posts.forEach((post) => terminal.write('- ' + post));
  const plan = await loadManifest(root, batch).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  const pending = plan?.items.filter((item) => item.status === 'pending').map((item) => item.id) ?? [];
  if (pending.length) terminal.write('Pendentes: ' + pending.join(', '));

  if (!manage) {
    const post = (await terminal.ask('Post para abrir ou Enter para voltar: ')).trim();
    if (post) terminal.write(await readPost(root, batch, post));
    return;
  }

  terminal.write('1. Excluir posts\n2. Excluir lote');
  if (pending.length) terminal.write('3. Retomar pendências');
  const selection = (await terminal.ask('Ação ou Enter para voltar: ')).trim();
  const confirm = async (targets: readonly string[]) => {
    terminal.write('Itens selecionados para exclusão:');
    for (const target of targets) {
      terminal.write('- ' + target);
      if (target.endsWith('.md')) terminal.write(await readPost(root, batch, target.slice(0, -3)));
    }
    return (await terminal.ask('Digite SIM para confirmar: ')).trim() === 'SIM';
  };
  if (selection === '1') {
    const list = (await terminal.ask('IDs dos posts separados por espaço: ')).trim();
    if (!list) return;
    const removed = await deletePosts(root, batch, list.split(/[\s,]+/), confirm);
    terminal.write(removed ? 'Posts excluídos.' : 'Exclusão cancelada.');
  } else if (selection === '2') {
    const removed = await deleteBatch(root, batch, confirm);
    terminal.write(removed ? 'Lote excluído.' : 'Exclusão cancelada.');
  } else if (selection === '3' && pending.length) {
    await resume(batch);
  } else if (selection) {
    throw new Error('Escolha uma ação disponível.');
  }
}
