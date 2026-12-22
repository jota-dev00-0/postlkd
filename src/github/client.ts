import axios from 'axios';
import { config } from '../config/config.js';

// Cliente axios configurado para a API do GitHub.
// O token é opcional, mas aumenta o limite de requisições.
export function createGithubClient(token?: string) {
  return axios.create({
    baseURL: 'https://api.github.com',
    headers: {
      Accept: 'application/vnd.github.raw',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export const githubClient = createGithubClient(config.githubToken);
