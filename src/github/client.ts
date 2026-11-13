import axios from 'axios';
import { config } from '../config/config.js';

// Cliente axios configurado para a API do GitHub.
// O token é opcional, mas aumenta o limite de requisições.
export const githubClient = axios.create({
  baseURL: 'https://api.github.com',
  headers: {
    Accept: 'application/vnd.github.raw',
    ...(config.githubToken
      ? { Authorization: `Bearer ${config.githubToken}` }
      : {}),
  },
});
