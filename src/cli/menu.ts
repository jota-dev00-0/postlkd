export interface Terminal {
  ask(prompt: string): Promise<string>;
  write(line: string): void;
  decorations: boolean;
}

export const menuItems = [
  'Criar', 'Consultar lotes', 'Gerenciar conteúdos', 'Configurações', 'Ajuda',
] as const;
export type MenuAction = typeof menuItems[number];

const descriptions = [
  'Gerar rascunhos a partir do GitHub',
  'Ler posts e prompts salvos',
  'Retomar ou excluir conteúdos',
  'Idioma, público e provedor',
  'Comandos e opções da CLI',
] as const;

const reset = '\x1b[0m';
const cyan = '\x1b[36m';
const bold = '\x1b[1m';
const dim = '\x1b[2m';
const green = '\x1b[32m';
const amber = '\x1b[33m';

export function questionPrompt(prompt: string, decorations: boolean): string {
  return decorations
    ? '\n' + cyan + '  ? ' + reset + bold + prompt + reset
    : '\n> ' + prompt;
}

export function heading(terminal: Terminal, label: string): void {
  terminal.write(terminal.decorations
    ? '\n' + dim + '  ── ' + reset + bold + cyan + label + reset + dim + ' ──────────────────' + reset
    : '\n' + label);
}

export function message(terminal: Terminal, kind: 'info' | 'progress' | 'success' | 'warning', value: string): void {
  if (!terminal.decorations) {
    terminal.write(value);
    return;
  }
  const mark = kind === 'success' ? '✓' : kind === 'warning' ? '!' : kind === 'progress' ? '◌' : '·';
  const color = kind === 'success' ? green : kind === 'warning' ? amber : kind === 'progress' ? cyan : dim;
  terminal.write('  ' + color + mark + reset + '  ' + value);
}

export function review(terminal: Terminal, rows: readonly [string, string][]): void {
  if (!terminal.decorations) {
    rows.forEach(([label, value]) => terminal.write(label + ': ' + value));
    return;
  }
  terminal.write('\n  ' + dim + '╭─ REVISÃO ' + '─'.repeat(37) + reset);
  for (const [label, value] of rows) {
    terminal.write('  ' + dim + '│' + reset + ' ' + cyan + label.padEnd(11) + reset + ' ' + value);
  }
  terminal.write('  ' + dim + '╰' + '─'.repeat(47) + reset);
}

function brand(terminal: Terminal): void {
  if (!terminal.decorations) {
    heading(terminal, 'Postlkd');
    return;
  }
  terminal.write('\n' + cyan + '  ╭' + '─'.repeat(48) + '╮' + reset);
  terminal.write(cyan + '  │' + reset + bold + '  POSTLKD' + reset + dim + '  /  content studio'.padEnd(39) + reset + cyan + '│' + reset);
  terminal.write(cyan + '  │' + reset + dim + '  GitHub  →  ideias  →  posts para LinkedIn'.padEnd(48) + reset + cyan + '│' + reset);
  terminal.write(cyan + '  ╰' + '─'.repeat(48) + '╯' + reset);
}

export async function runMenu(
  terminal: Terminal,
  actions: Record<MenuAction, () => Promise<void> | void>,
): Promise<void> {
  for (;;) {
    brand(terminal);
    menuItems.forEach((item, index) => terminal.write(terminal.decorations
      ? '  ' + cyan + String(index + 1).padStart(2, '0') + reset + '  ' + bold + item.padEnd(22) + reset + dim + descriptions[index] + reset
      : (index + 1) + '. ' + item));
    terminal.write(terminal.decorations ? '  ' + dim + '00  Sair' + reset : '0. Sair');
    const answer = (await terminal.ask('Escolha: ')).trim();
    if (answer === '0' || answer === '') return;
    const action = /^[1-5]$/.test(answer) ? menuItems[Number(answer) - 1] : undefined;
    if (action) await actions[action]();
    else message(terminal, 'warning', 'Escolha uma opção de 0 a 5.');
  }
}
