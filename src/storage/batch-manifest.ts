import { randomUUID } from 'node:crypto';
import { lstat, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { batchPath } from './batch-paths.js';
import { listPosts } from './post-files.js';

export interface PlannedItem<T> {
  id: string;
  status: 'pending' | 'completed' | 'removed';
  payload: T;
}

export interface BatchManifest<T = unknown, U = unknown> {
  version: 1;
  options: U;
  items: PlannedItem<T>[];
}

export async function saveManifest<T, U>(root: string, batch: string, manifest: BatchManifest<T, U>): Promise<void> {
  const dir = await batchPath(root, batch);
  const pending = join(dir, '.' + randomUUID());
  try {
    await writeFile(pending, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(pending, join(dir, 'plan.json'));
  } finally {
    await rm(pending, { force: true });
  }
}

export async function loadManifest<T, U>(root: string, batch: string): Promise<BatchManifest<T, U>> {
  const path = join(await batchPath(root, batch), 'plan.json');
  if (!(await lstat(path)).isFile()) throw new Error('Plano de lote inválido.');
  const plan = JSON.parse(await readFile(path, 'utf8')) as BatchManifest<T, U>;
  if (plan?.version !== 1 || !Array.isArray(plan.items) || new Set(plan.items.map((item) => item.id)).size !== plan.items.length ||
      !plan.items.every((item) => /^post-\d{2,}$/.test(item.id) && ['pending', 'removed', 'completed'].includes(item.status))) {
    throw new Error('Plano de lote inválido.');
  }
  const saved = new Set(await listPosts(root, batch));
  for (const item of plan.items) {
    if (item.status === 'pending' && saved.has(item.id)) item.status = 'completed';
  }
  return plan;
}

export async function withBatch<T>(root: string, batch: string, action: () => Promise<T>): Promise<T> {
  const path = join(await batchPath(root, batch), '.working');
  try {
    await writeFile(path, String(process.pid), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new Error('Este lote está em processamento. Aguarde ou remova a trava .working se o processo anterior encerrou abruptamente.');
    }
    throw error;
  }
  try {
    return await action();
  } finally {
    await rm(path, { force: true });
  }
}
