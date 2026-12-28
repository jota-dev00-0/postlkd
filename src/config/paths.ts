import { homedir } from 'node:os';
import { readFileSync } from 'node:fs';
import { join, isAbsolute, win32, posix } from 'node:path';
import { execFileSync } from 'node:child_process';

function xdgDirectory(value: string | undefined, fallback: string): string {
  return value && isAbsolute(value) ? value : join(homedir(), fallback);
}

export function configDirectory(): string {
  return join(xdgDirectory(process.env.XDG_CONFIG_HOME, '.config'), 'postlkd');
}

export function dataDirectory(): string {
  return join(xdgDirectory(process.env.XDG_DATA_HOME, '.local/share'), 'postlkd');
}

// Lê a pasta Documentos configurada pelo XDG sem executar comandos do arquivo.
function xdgDocumentsDirectory(): string {
  const home = homedir();
  const configured = process.env.XDG_DOCUMENTS_DIR;
  if (configured && isAbsolute(configured)) return configured;

  try {
    const directory = xdgDirectory(process.env.XDG_CONFIG_HOME, '.config');
    const content = readFileSync(join(directory, 'user-dirs.dirs'), 'utf8');
    const match = /^\s*XDG_DOCUMENTS_DIR="([^"\n]*)"\s*$/m.exec(content);
    if (match) {
      const path = match[1].replace(/^\$HOME(?=\/|$)|^\$\{HOME\}(?=\/|$)/, () => home);
      if (isAbsolute(path) && !path.includes('$') && !path.includes('\\')) return path;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return join(home, 'Documents');
}

type NativePlatform = 'win32' | 'darwin';
type RunCommand = (command: string, args: string[]) => string;

const runNativeCommand: RunCommand = (command, args) => execFileSync(command, args, {
  encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
});

// Consulta a pasta conhecida do sistema, incluindo redirecionamentos.
export function nativeDocumentsDirectory(platform: NativePlatform, run: RunCommand = runNativeCommand): string {
  const command = platform === 'win32'
    ? win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    : '/usr/bin/osascript';
  const args = platform === 'win32'
    ? ['-NoProfile', '-NonInteractive', '-Command',
      '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); ' +
      '[Environment]::GetFolderPath([Environment+SpecialFolder]::MyDocuments, [Environment+SpecialFolderOption]::DoNotVerify)']
    : ['-e', 'POSIX path of (path to documents folder from user domain)'];
  try {
    const path = run(command, args).replace(/^\uFEFF/, '').trim();
    if ((platform === 'win32' ? win32 : posix).isAbsolute(path)) return path;
  } catch {
    // O erro abaixo indica como configurar um destino alternativo.
  }
  throw new Error('Não foi possível localizar a pasta Documentos. Configure POSTLKD_OUTPUT_DIR.');
}

export function documentsDirectory(): string {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    return nativeDocumentsDirectory(process.platform);
  }
  return xdgDocumentsDirectory();
}

export function postsDirectory(): string {
  return join(documentsDirectory(), 'posts-LinkedIn');
}
