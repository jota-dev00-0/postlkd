import { defaults, readPreferences, savePreferences, type Preferences } from '../config/preferences.js';
import { createBatch, resumeBatch, type BatchResult } from '../core/post-batch.js';
import { InsufficientSources } from '../core/post-draft.js';
import { assertRequest, DEFAULT_HASHTAGS, DEFAULT_QUANTITY, modes, type PostRequest } from '../core/post-planner.js';
import { groqNotice, groqPostModel } from '../core/llm/post-provider.js';
import { redactSecrets } from '../core/post-context.js';
import { discoverDocuments, discoveryDefaults, NoMarkdownSources, type SourceDocument } from '../github/documents.js';
import { repositoryName } from '../github/repositories.js';
import { outputRoot } from '../storage/batch-paths.js';
import { heading, message, review, type Terminal } from './menu.js';

class Cancelled extends Error {}

async function input(terminal: Terminal, prompt: string, fallback = '') {
  const answer = (await terminal.ask(prompt + (fallback ? ' [' + fallback + ']' : '') + ': ')).trim();
  if (answer === ':sair') throw new Cancelled('Operação cancelada.');
  return answer || fallback;
}

async function authorPreferences(terminal: Terminal, preferences: Preferences): Promise<Preferences> {
  const language = await input(terminal, 'Idioma', preferences.language);
  const audience = await input(terminal, 'Público', preferences.audience);
  const tone = await input(terminal, 'Tom', preferences.tone);
  const length = await input(terminal, 'Tamanho (curto, médio ou longo)', preferences.length);
  if (length !== 'curto' && length !== 'médio' && length !== 'longo') throw new Error('Tamanho inválido.');
  return { ...preferences, language, audience, tone, length };
}

export async function configure(terminal: Terminal): Promise<void> {
  heading(terminal, 'Configurações');
  const previous = await readPreferences();
  const preferences = await authorPreferences(terminal, previous);
  message(terminal, 'info', 'Provedor: Groq Free · openai/gpt-oss-20b');
  const enabled = await input(terminal, 'Habilitar conta no plano gratuito da Groq? (s/N)', previous.groqFree ? 's' : 'n');
  await savePreferences({ ...preferences, groqFree: enabled.toLowerCase() === 's' });
  message(terminal, 'success', 'Preferências salvas. Modo de imagem: somente prompt.');
}

function positiveSetting(key: string, fallback?: number): number | undefined {
  const raw = process.env[key];
  return raw === undefined || raw === '' ? fallback : Number(raw);
}

async function consent(terminal: Terminal, savedFree: boolean): Promise<boolean> {
  if (savedFree) message(terminal, 'info', 'Conta Groq Free habilitada nas preferências.');
  message(terminal, 'warning', groqNotice);
  const prompt = savedFree ? 'Autoriza o envio à Groq? (s/N)' : 'Habilita Groq Free nesta sessão e autoriza o envio? (s/N)';
  return (await input(terminal, prompt)).toLowerCase() === 's';
}

export function showBatchResult(terminal: Terminal, result: BatchResult): void {
  if (terminal.decorations) heading(terminal, 'Resultado do lote');
  message(terminal, result.completed.length ? 'success' : 'warning',
    'Lote ' + result.id + ' · ' + result.completed.length + ' post(s) salvo(s).');
  if (result.reason) message(terminal, 'warning', result.reason);
  if (result.pending.length) message(terminal, 'warning',
    'Pendentes: ' + result.pending.join(', ') + '. Use Gerenciar conteúdos para retomar.');
  message(terminal, 'info', 'Abra o histórico para copiar o prompt visual. Edite o Markdown no seu editor.');
}

export async function createFromTerminal(
  terminal: Terminal,
  signal?: AbortSignal,
  dependencies = { readPreferences, discoverDocuments, createBatch, groqPostModel, outputRoot },
): Promise<void> {
  let stage = 'Configuração';
  try {
    heading(terminal, 'Criar posts');
    message(terminal, 'info', 'Digite :sair em qualquer pergunta para cancelar.');
    const saved = await dependencies.readPreferences();
    const raw = await input(terminal, 'Repositórios públicos (URL ou owner/repo, separados por espaço)');
    if (!raw) return;
    let repositories = [...new Set(raw.split(/[\s,]+/).map(repositoryName))];
    const quantity = Number(await input(terminal, 'Quantidade de posts', String(DEFAULT_QUANTITY)));
    const selection = await input(terminal, 'Tipo (1 apresentação, 2 educativo, 3 combinação)', '3');
    const mode = /^[1-3]$/.test(selection) ? modes[Number(selection) - 1] : undefined;
    if (!mode) throw new Error('Escolha um tipo de 1 a 3.');
    const { language, audience, tone, length } = await authorPreferences(terminal, saved ?? defaults);
    const focus = await input(terminal, 'Foco');
    let allocation: PostRequest['allocation'];
    if (repositories.length > 1 &&
        (await input(terminal, 'Deseja distribuir a quantidade por repositório? (s/N)')).toLowerCase() === 's') {
      allocation = {};
      for (const repository of repositories) allocation[repository] = Number(await input(terminal, 'Posts de ' + repository, '0'));
    }
    const hashtagMax = Number(await input(terminal, 'Máximo de hashtags', String(DEFAULT_HASHTAGS)));
    const request: PostRequest = {
      quantity, mode, focus, notes: '', preferences: { language, audience, tone, length }, allocation, hashtagMax,
      tokenCap: positiveSetting('POSTLKD_TOKEN_CAP'),
    };
    assertRequest(request);
    if (terminal.decorations) review(terminal, [
      ['Fontes', repositories.join(', ')],
      ['Formato', quantity + ' post(s) · ' + mode + ' · ' + language + ' · ' + length],
      ['Público', audience + ' · Tom: ' + tone],
      ['Foco', focus || '(automático pelas fontes)'],
      ['Provedor', 'Groq Free · imagem: somente prompt'],
    ]);
    else {
      terminal.write('Fontes: ' + repositories.join(', '));
      terminal.write(quantity + ' post(s) · ' + mode + ' · ' + language + ' · ' + length);
      terminal.write('Público: ' + audience + ' · Tom: ' + tone);
      terminal.write('Foco: ' + (focus || '(automático pelas fontes)'));
      terminal.write('Groq Free · imagem: somente prompt');
    }
    if (!await consent(terminal, saved.groqFree)) throw new Cancelled('Operação cancelada.');

    stage = 'Descoberta';
    signal?.throwIfAborted();
    let docs: SourceDocument[];
    for (;;) {
      message(terminal, 'progress', 'Buscando Markdown público...');
      try {
        docs = await dependencies.discoverDocuments(repositories, {
          ...discoveryDefaults,
          maxFiles: positiveSetting('POSTLKD_MAX_FILES', discoveryDefaults.maxFiles)!,
          maxBytes: positiveSetting('POSTLKD_MAX_FILE_BYTES', discoveryDefaults.maxBytes)!,
        }, (line) => message(terminal, 'info', line));
        break;
      } catch (error) {
        if (!(error instanceof NoMarkdownSources)) throw error;
        message(terminal, 'warning', 'Descoberta: ' + error.message);
        const other = await input(terminal, 'Informe outro repositório público ou pressione Enter para voltar');
        if (!other) return;
        repositories = [...new Set([...repositories, ...other.split(/[\s,]+/).map(repositoryName)])];
        if (request.allocation) {
          const selected = (await input(terminal, 'Redefinir a distribuição para automática com as novas fontes? (s/N)')).toLowerCase();
          if (selected !== 's') return;
          request.allocation = undefined;
        }
      }
    }
    const services = { root: dependencies.outputRoot(), signal, report: (line: string) => {
      message(terminal, line.startsWith('Salvo:') ? 'success' : 'progress', line);
    },
      model: dependencies.groqPostModel({ free: true, consent: true }) };
    stage = 'Geração';
    for (;;) {
      let result;
      try {
        result = await dependencies.createBatch(services, request, docs, async (available) => {
          message(terminal, 'warning', 'As fontes sustentam ' + available + ' de ' + request.quantity + ' pautas.');
          return (await input(terminal, 'Gerar apenas essas pautas? (s/N)')).toLowerCase() === 's';
        });
      } catch (error) {
        if (!(error instanceof InsufficientSources)) throw error;
        message(terminal, 'warning', error.message);
      }
      if (result) {
        showBatchResult(terminal, result);
        return;
      }
      const notes = await input(terminal, 'Forneça informações adicionais ou pressione Enter para voltar');
      if (!notes) return;
      request.notes = notes;
    }
  } catch (error) {
    if (error instanceof Cancelled || signal?.aborted) message(terminal, 'warning', 'Operação cancelada.');
    else message(terminal, 'warning', stage + ': ' + redactSecrets(error instanceof Error ? error.message : 'falha inesperada.'));
  }
}

export async function resumeFromTerminal(terminal: Terminal, root: string, id: string, signal?: AbortSignal): Promise<void> {
  const saved = await readPreferences();
  if (!await consent(terminal, saved.groqFree)) return;
  const result = await resumeBatch({ root, signal, report: (line) => message(terminal, 'progress', line),
    model: groqPostModel({ free: true, consent: true }) }, id);
  showBatchResult(terminal, result);
}
