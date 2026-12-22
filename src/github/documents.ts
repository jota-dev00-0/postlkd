import { publicRepository, readGithub, repositoryName, sourceError, type GithubRead } from './repositories.js';

export interface SourceDocument {
  repository: string;
  revision: string;
  path: string;
  text: string;
}

export class NoMarkdownSources extends Error {
  constructor(rateLimited = false) {
    super(rateLimited
      ? 'A busca foi interrompida pelo limite de requisições do GitHub. Aguarde a renovação ou configure GITHUB_TOKEN.'
      : 'Nenhum Markdown elegível foi encontrado nas fontes.');
  }
}

interface TreeEntry {
  type: 'blob' | 'tree' | 'commit';
  path: string;
  sha: string;
  mode?: string;
  size?: number;
}

interface Tree { tree: TreeEntry[]; truncated?: boolean }
interface Revision { sha: string; commit: { tree: { sha: string } } }

export interface DiscoveryOptions {
  maxFiles: number;
  maxBytes: number;
  ignored: readonly string[];
}

export const discoveryDefaults: DiscoveryOptions = {
  maxFiles: 50,
  maxBytes: 128 * 1024,
  ignored: ['.git', 'node_modules', 'vendor', 'dist', 'build'],
};

async function listTree(read: GithubRead, location: string, sha: string, options: DiscoveryOptions): Promise<TreeEntry[]> {
  const all = await read(location + '/git/trees/' + sha + '?recursive=1') as Tree;
  if (!all.truncated) return all.tree;

  const pending = [{ sha, prefix: '' }];
  const files: TreeEntry[] = [];
  for (const { sha: directory, prefix } of pending) {
    const current = await read(location + '/git/trees/' + directory) as Tree;
    if (current.truncated) throw new Error('Uma subárvore retornou incompleta.');
    for (const entry of current.tree) {
      const path = prefix + entry.path;
      if (entry.type === 'tree' && !options.ignored.includes(entry.path)) {
        pending.push({ sha: entry.sha, prefix: path + '/' });
      }
      files.push({ ...entry, path });
    }
  }
  return files;
}

export async function discoverDocuments(
  inputs: readonly string[],
  options: DiscoveryOptions = discoveryDefaults,
  report: (message: string) => void = () => {},
  read: GithubRead = readGithub,
): Promise<SourceDocument[]> {
  if (![options.maxBytes, options.maxFiles].every((value) => Number.isSafeInteger(value) && value > 0)) {
    throw new Error('Configure limites positivos de arquivos e bytes.');
  }
  const documents: SourceDocument[] = [];
  const seen = new Set<string>();
  let rateLimited = false;
  for (const input of inputs) {
    let name: string;
    try {
      name = repositoryName(input);
    } catch {
      report('Fonte inválida. Use uma URL GitHub ou owner/repo.');
      continue;
    }
    if (seen.has(name)) continue;
    seen.add(name);

    let repository;
    try {
      repository = await publicRepository(name, read);
    } catch (error) {
      const message = (error as Error).message;
      if (message.includes('limite de requisições da API do GitHub')) rateLimited = true;
      report(message);
      continue;
    }
    const location = '/repos/' + name;
    try {
      const current = await read(location + '/commits/' + encodeURIComponent(repository.branch)) as Revision;
      if (!/^[a-f\d]{40,64}$/i.test(current.sha) || !/^[a-f\d]{40,64}$/i.test(current.commit.tree.sha)) {
        throw new Error('Revisão inválida.');
      }
      const entries = await listTree(read, location, current.commit.tree.sha, options);
      let eligible = 0;
      let truncated = false;
      for (const entry of entries) {
        if (entry.path.split('/').some((segment) => options.ignored.includes(segment))) {
          if (entry.type === 'tree' || /\.md$/i.test(entry.path)) report(name + ': excluído ' + entry.path + ' (diretório ignorado)');
          continue;
        }
        if (entry.type !== 'blob' || !/\.md$/i.test(entry.path) || entry.mode === '120000') continue;
        if (entry.size !== undefined && entry.size > options.maxBytes) {
          report(name + ': excluído ' + entry.path + ' (limite de bytes)');
          continue;
        }
        if (eligible >= options.maxFiles) {
          if (!truncated) report(name + ': descoberta truncada pelo limite de ' + options.maxFiles + ' arquivos');
          truncated = true;
          continue;
        }
        try {
          if (!/^[a-f\d]{40,64}$/i.test(entry.sha)) throw new Error('Blob inválido.');
          const blob = await read(location + '/git/blobs/' + entry.sha, true);
          if (typeof blob !== 'string') throw new Error('Blob inválido.');
          if (Buffer.byteLength(blob) > options.maxBytes) {
            report(name + ': excluído ' + entry.path + ' (limite de bytes)');
            continue;
          }
          if (blob.trim()) {
            documents.push({ repository: name, revision: current.sha, path: entry.path, text: blob });
            eligible++;
          }
        } catch (error) {
          const reason = sourceError(error);
          if (reason.startsWith('limite de requisições')) rateLimited = true;
          report(name + '/' + entry.path + ': ' + reason);
        }
      }
      if (!eligible) report(name + ': nenhum Markdown elegível.');
    } catch (error) {
      const reason = sourceError(error);
      if (reason.startsWith('limite de requisições')) rateLimited = true;
      report(name + ': ' + reason);
    }
  }
  if (!documents.length) throw new NoMarkdownSources(rateLimited);
  return documents;
}
