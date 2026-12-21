import { readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { batchPath, contentPath } from './batch-paths.js';
import { loadManifest, saveManifest, withBatch } from './batch-manifest.js';

type Confirm = (targets: readonly string[]) => Promise<boolean>;

export async function deletePosts(root: string, batch: string, ids: readonly string[], confirm: Confirm): Promise<boolean> {
  if (!ids.length || !ids.every((id) => /^post-\d{2,}$/.test(id))) throw new Error('Selecione posts válidos.');
  return withBatch(root, batch, async () => {
    const content = await contentPath(root, batch);
    const files = await readdir(content, { withFileTypes: true });
    const targets = files.filter((entry) => {
      const match = /^(post-\d{2,})\.(?:md|png|jpe?g|webp|gif|avif)$/i.exec(entry.name);
      return match && ids.includes(match[1]);
    });
    if (!targets.length) throw new Error('Nenhum arquivo corresponde à seleção.');
    if (!targets.every((entry) => entry.isFile())) throw new Error('A seleção contém um caminho de arquivo inválido.');
    const names = targets.map((entry) => entry.name).sort();
    const visible = new Set(names.map((name) => name.slice(0, name.lastIndexOf('.'))));
    if (!ids.every((id) => visible.has(id))) throw new Error('Selecione somente posts com arquivos no lote.');
    if (!await confirm(names)) return false;

    const plan = await loadManifest(root, batch).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined;
      throw error;
    });
    if (plan) {
      for (const item of plan.items) if (visible.has(item.id)) item.status = 'removed';
      await saveManifest(root, batch, plan);
    }
    if (await contentPath(root, batch) !== content) throw new Error('A pasta de conteúdo mudou.');
    for (const name of names) await rm(join(content, name));
    return true;
  });
}

export async function deleteBatch(root: string, batch: string, confirm: Confirm): Promise<boolean> {
  return withBatch(root, batch, async () => {
    const path = await batchPath(root, batch);
    if (!await confirm([batch])) return false;
    if (await batchPath(root, batch) !== path || dirname(path) === path) throw new Error('A pasta do lote mudou.');
    await rm(path, { recursive: true });
    return true;
  });
}
