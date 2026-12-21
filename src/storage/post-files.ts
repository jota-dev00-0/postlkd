import { randomUUID } from 'node:crypto';
import { link, lstat, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PostSource } from '../core/post-context.js';
import { contentPath } from './batch-paths.js';

export interface Draft {
  title: string;
  body: string;
  hashtags: string[];
  imagePrompt: string;
  sources: PostSource[];
}

const postName = /^post-\d{2,}$/;

export function postId(number: number): string {
  return 'post-' + String(number).padStart(2, '0');
}

export function markdown(draft: Draft): string {
  const sources = draft.sources.map(({ repository, revision, path, chunk }) => {
    const url = 'https://github.com/' + repository + '/blob/' + encodeURIComponent(revision) +
      '/' + path.split('/').map((part) => encodeURIComponent(part)).join('/');
    const label = (repository + '/' + path).replace(/[\[\]\r\n]/g, '\\$&');
    return '- [' + label + '](' + url + ')' + (chunk ? ' · trecho ' + chunk : '');
  });
  return ['# ' + draft.title, draft.body, '## Hashtags', draft.hashtags.join(' '),
    '## Prompt de imagem', draft.imagePrompt, '## Fontes', sources.join('\n')].join('\n\n') + '\n';
}

export async function writePost(root: string, batch: string, id: string, draft: Draft): Promise<void> {
  if (!postName.test(id)) throw new Error('Identificador de post inválido.');
  const dir = await contentPath(root, batch);
  const temporary = join(dir, '.' + randomUUID());
  try {
    await writeFile(temporary, markdown(draft), { flag: 'wx' });
    // Publish the complete file atomically and preserve any file already edited by the author.
    await link(temporary, join(dir, id + '.md'));
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function listPosts(root: string, batch: string): Promise<string[]> {
  const entries = await readdir(await contentPath(root, batch), { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.md') && postName.test(entry.name.slice(0, -3)))
    .map((entry) => entry.name.slice(0, -3)).sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)));
}

export async function readPost(root: string, batch: string, id: string): Promise<string> {
  if (!postName.test(id)) throw new Error('Identificador de post inválido.');
  const path = join(await contentPath(root, batch), id + '.md');
  if (!(await lstat(path)).isFile()) throw new Error('Arquivo de post inválido.');
  return readFile(path, 'utf8');
}
