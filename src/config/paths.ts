import { homedir } from 'node:os';
import { join, isAbsolute } from 'node:path';

function xdgDirectory(value: string | undefined, fallback: string): string {
  return value && isAbsolute(value) ? value : join(homedir(), fallback);
}

export function configDirectory(): string {
  return join(xdgDirectory(process.env.XDG_CONFIG_HOME, '.config'), 'postlkd');
}

export function dataDirectory(): string {
  return join(xdgDirectory(process.env.XDG_DATA_HOME, '.local/share'), 'postlkd');
}
