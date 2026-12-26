import { lstat, mkdir, readdir, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { dataDirectory } from '../config/paths.js';

const batchName = /^post-\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])(?:-\d{2,})?$/;

export function outputRoot(): string {
  return process.env.POSTLKD_OUTPUT_DIR
    ? resolve(process.env.POSTLKD_OUTPUT_DIR)
    : join(dataDirectory(), 'output');
}

export function isoWeek(date: Date): string {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const year = day.getUTCFullYear();
  const week = Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return year + '-W' + String(week).padStart(2, '0');
}

export async function reserveBatch(root: string, date = new Date()): Promise<string> {
  await mkdir(root, { recursive: true });
  const base = 'post-' + isoWeek(date);
  for (let next = 1; ; next++) {
    const id = base + (next === 1 ? '' : '-' + String(next).padStart(2, '0'));
    const directory = join(root, id);
    try {
      await mkdir(directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue;
      throw error;
    }
    await mkdir(join(directory, 'content'));
    return id;
  }
}

export async function batchPath(root: string, id: string): Promise<string> {
  if (!batchName.test(id)) throw new Error('Identificador de lote inválido.');
  const canonical = await realpath(root);
  const path = join(canonical, id);
  if (!(await lstat(path)).isDirectory() || await realpath(path) !== path) {
    throw new Error('O lote está fora da raiz de saída configurada.');
  }
  return path;
}

export async function contentPath(root: string, id: string): Promise<string> {
  const path = join(await batchPath(root, id), 'content');
  if (!(await lstat(path)).isDirectory() || await realpath(path) !== path) {
    throw new Error('A pasta de conteúdo está fora da raiz de saída configurada.');
  }
  return path;
}

export async function listBatches(root: string): Promise<string[]> {
  try {
    return (await readdir(root, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && batchName.test(entry.name))
      .map((entry) => entry.name).sort().reverse();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}
