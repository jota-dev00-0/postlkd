export interface Terminal {
  ask(prompt: string): Promise<string>;
  write(line: string): void;
  decorations: boolean;
}

export const menuItems = [
  'Criar', 'Consultar lotes', 'Gerenciar conteúdos', 'Configurações', 'Ajuda',
] as const;
export type MenuAction = typeof menuItems[number];

export function questionPrompt(prompt: string, decorations: boolean): string {
  return '\n' + (decorations ? '\x1b[36m›\x1b[0m ' : '> ') + prompt;
}

export function heading(terminal: Terminal, label: string): void {
  terminal.write(terminal.decorations
    ? '\n\x1b[36m┌─ ' + label + ' ─┐\x1b[0m'
    : '\n' + label);
}

export async function runMenu(
  terminal: Terminal,
  actions: Record<MenuAction, () => Promise<void> | void>,
): Promise<void> {
  for (;;) {
    heading(terminal, 'Postlkd');
    menuItems.forEach((item, index) => terminal.write((index + 1) + '. ' + item));
    terminal.write('0. Sair');
    const answer = (await terminal.ask('Escolha: ')).trim();
    if (answer === '0' || answer === '') return;
    const action = /^[1-5]$/.test(answer) ? menuItems[Number(answer) - 1] : undefined;
    if (action) await actions[action]();
    else terminal.write('Escolha uma opção de 0 a 5.');
  }
}
