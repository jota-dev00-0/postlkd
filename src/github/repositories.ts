import { githubClient } from './client.js';

export type GithubRead = (path: string, raw?: boolean) => Promise<unknown>;
export const readGithub: GithubRead = async (path, raw = false) => {
  const response = await githubClient.get(path, {
    headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
    responseType: raw ? 'text' : 'json',
    timeout: 20_000,
    maxContentLength: 32_000_000,
  });
  return response.data;
};

export interface PublicRepository {
  name: string;
  branch: string;
}

export function repositoryName(input: string): string {
  const match = /^(?:https?:\/\/github\.com\/)?([a-z\d][a-z\d-]*)\/([a-z\d_.-]+?)\/?$/i.exec(input.trim());
  if (!match || ['.', '..'].includes(match[2])) throw new Error('Use uma URL GitHub ou owner/repo.');
  const repository = match[2].replace(/\.git$/i, '');
  if (!repository || ['.', '..'].includes(repository)) throw new Error('Nome de repositório inválido.');
  return (match[1] + '/' + repository).toLowerCase();
}

export function sourceError(error: unknown): string {
  const response = (error as { response?: { status?: number; headers?: Record<string, string> } })?.response;
  if (response?.status === 429 || response?.headers?.['x-ratelimit-remaining'] === '0') {
    return 'limite de requisições da API do GitHub atingido; aguarde a renovação ou configure GITHUB_TOKEN';
  }
  if (response?.status === 401 || response?.status === 403 || response?.status === 404) return 'repositório ou arquivo inacessível';
  return response?.status ? 'GitHub retornou HTTP ' + response.status : 'falha de rede ou resposta inválida do GitHub';
}

export async function publicRepository(input: string, read: GithubRead = readGithub): Promise<PublicRepository> {
  const name = repositoryName(input);
  let metadata: { private?: boolean; visibility?: string; default_branch?: string };
  try {
    metadata = await read('/repos/' + name) as typeof metadata;
  } catch (error) {
    throw new Error(name + ': ' + sourceError(error));
  }
  if (!metadata || metadata.private !== false || (metadata.visibility && metadata.visibility !== 'public')) {
    throw new Error(name + ': fonte indisponível. O MVP aceita repositórios públicos.');
  }
  if (!metadata.default_branch) throw new Error(name + ': branch padrão indisponível.');
  return { name, branch: metadata.default_branch };
}
