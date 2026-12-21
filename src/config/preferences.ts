import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export interface Preferences {
  language: string;
  tone: string;
  audience: string;
  length: 'curto' | 'médio' | 'longo';
  groqFree: boolean;
  image: 'prompt';
}

export const defaults: Preferences = {
  language: 'pt-BR', tone: 'profissional', audience: 'desenvolvedores',
  length: 'médio', groqFree: false, image: 'prompt',
};

function preferencePath(): string {
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'postlkd', 'preferences.json');
}

function validate(input: Partial<Preferences>): Preferences {
  const { language, tone, audience, length, groqFree } = input;
  if (![language, tone, audience].every((value) => typeof value === 'string' && value.trim()) ||
      !length || !['curto', 'médio', 'longo'].includes(length) || typeof groqFree !== 'boolean') {
    throw new Error('Preferências inválidas. Revise o arquivo de configuração.');
  }
  return { language: language!, tone: tone!, audience: audience!, length, groqFree, image: 'prompt' };
}

export async function readPreferences(path = preferencePath()): Promise<Preferences> {
  try {
    return validate({ ...defaults, ...JSON.parse(await readFile(path, 'utf8')) });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { ...defaults };
    throw error;
  }
}

export async function savePreferences(input: Preferences, path = preferencePath()): Promise<void> {
  const data = validate(input);
  await mkdir(dirname(path), { recursive: true });
  const temporary = path + '.' + randomUUID();
  try {
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
