import { githubClient } from './client.js';
import type { Readme } from '../types/index.js';

// Busca o README.md de um repositório e retorna seu conteúdo em markdown
async function getReadme(owner: string, repo: string): Promise<Readme> {
  try {
    const response = await githubClient.get(`/repos/${owner}/${repo}/readme`);

    // Com o Accept "application/vnd.github.raw" a resposta já é o markdown puro
    const documentation =
      typeof response.data === 'string'
        ? response.data
        : Buffer.from(response.data.content, 'base64').toString('utf-8');

    return { documentation };
  } catch (error) {
    console.error(`Error fetching README for ${owner}/${repo}:`, error);
    throw error;
  }
}

export { getReadme };
