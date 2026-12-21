# Tarefas · Arquivos semanais, histórico e exclusão

**Status**: Approved
**Approved**: 2026-12-21 - user: "aprovo a execucao, porem commit ao final de cada task, agora execute"
**Build**: `npm run build; npm run typecheck`
**Run behavior**: `node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

## Test Coverage Matrix

O manifesto atual fornece build e checagem de tipos. Proposta para aprovação: usar `node:test` e `node:assert/strict` com os módulos compilados. Testes simulam GitHub, Chroma e Groq nas fronteiras necessárias, sem consumir a cota do usuário.

| Camada | Tipo | Cobertura | Arquivo | Comando |
| --- | --- | --- | --- | --- |
| Domínio e adaptadores | Unitário e integração | Um cenário por critério, incluindo limites e falhas | `test/05-arquivos.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs` |
| CLI e persistência | Integração | Fluxo do usuário, cancelamento e estado real em diretório temporário | `test/05-arquivos.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs` |

## Gate Check Commands

| Gate | Comando |
| --- | --- |
| Build | `npm run build && npm run typecheck` |
| Tarefa | `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs` |

## Execution Plan

### Phase 1: Implementação

```
T1 → T2 → T3 → T4 → T5
```

## Task Breakdown

### T1: Reservar a pasta semanal sem colisões

**What**: Calcular ano e semana ISO via data local e reservar o diretório de lote com criação exclusiva. Validar os caminhos sob a raiz configurada.
**Where**: `src/storage/batch-paths.ts`
**Depends on**: None
**Requirement**: RF-35, RNF-06, RNF-10, RF-32

**Done when**:

- [x] Passam os checks C4, C13, C14 aplicáveis à tarefa, com os testes escritos em `test/05-arquivos.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

### T2: Persistir cada rascunho em Markdown

**What**: Formatar o Markdown e gravar arquivo completo por item sem sobrescrita automática. Reler o texto corrente para o histórico.
**Where**: `src/storage/post-files.ts`
**Depends on**: T1
**Requirement**: RF-32, RF-33, RF-36

**Done when**:

- [x] Passam os checks C1, C2, C5, C15 aplicáveis à tarefa, com os testes escritos em `test/05-arquivos.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

### T3: Persistir o progresso do plano semanal

**What**: Registrar pautas pendentes, concluídas ou removidas. Reconciliar o manifesto com o arquivo salvo durante a retomada.
**Where**: `src/storage/batch-manifest.ts`
**Depends on**: T2
**Requirement**: RF-40

**Done when**:

- [x] Passam os checks C12, C16 aplicáveis à tarefa, com os testes escritos em `test/05-arquivos.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

### T4: Remover alvos locais confirmados

**What**: Enumerar seleção, conferir a raiz física e remover somente o alvo confirmado, incluindo imagem associada quando existente. Preservar as demais pautas.
**Where**: `src/storage/delete-content.ts`
**Depends on**: T3
**Requirement**: RF-37, RF-38, RF-05, RF-39, RNF-06, RNF-10

**Done when**:

- [x] Passam os checks C6, C7, C8, C9, C10, C11, C13 aplicáveis à tarefa, com os testes escritos em `test/05-arquivos.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

### T5: Expor histórico e gestão na CLI

**What**: Abrir lotes e arquivos atuais, mostrar o alvo da exclusão e pedir confirmação, e encaminhar a retomada ao orquestrador após 04-posts T4.
**Where**: `src/cli/history.ts`
**Depends on**: T4
**Requirement**: RF-36, RF-37, RF-38, RF-05, RF-39, RF-40

**Done when**:

- [x] Passam os checks C5, C6, C7, C8, C9, C10, C11, C12, C15, C16 aplicáveis à tarefa, com os testes escritos em `test/05-arquivos.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/05-arquivos.test.mjs`

## Checks

**C1** - WHEN um post termina com sucesso THEN a persistência SHALL salvar imediatamente seu próprio Markdown em content/ do lote semanal. (RF-32, AC 1)
Proof: run behavior | ok 05-arquivos AC 01

**C2** - O Markdown salvo SHALL conter texto, hashtags, prompt de imagem e fontes daquele post. (RF-33, AC 2)
Proof: run behavior | ok 05-arquivos AC 02

**C4** - WHEN duas criações reservam um lote na mesma semana THEN cada criação SHALL obter uma pasta distinta sem alterar conteúdo anterior. (RF-35, RNF-06, AC 4)
Proof: run behavior | ok 05-arquivos AC 04

**C5** - WHEN o usuário consulta o histórico THEN a CLI SHALL listar lotes e permitir abrir um lote e visualizar cada post nele salvo. (RF-36, AC 5)
Proof: run behavior | ok 05-arquivos AC 05

**C6** - WHEN o usuário seleciona um ou mais posts para remoção THEN a CLI SHALL mostrar os textos e imagens associados e solicitar confirmação. (RF-37, AC 6)
Proof: run behavior | ok 05-arquivos AC 06

**C7** - WHEN o usuário confirma a remoção dos posts selecionados THEN a persistência SHALL remover apenas os arquivos associados à seleção exibida. (RF-37, AC 7)
Proof: run behavior | ok 05-arquivos AC 07

**C8** - WHEN o usuário pede a remoção de um lote THEN a CLI SHALL exibir o alvo e solicitar confirmação. (RF-38, AC 8)
Proof: run behavior | ok 05-arquivos AC 08

**C9** - WHEN o usuário confirma a remoção do lote THEN a persistência SHALL remover somente o lote exibido. (RF-38, AC 9)
Proof: run behavior | ok 05-arquivos AC 09

**C10** - WHEN o usuário cancela a confirmação THEN todos os arquivos da seleção SHALL permanecer intactos. (RF-05, AC 10)
Proof: run behavior | ok 05-arquivos AC 10

**C11** - O histórico SHALL permitir gerir os conteúdos sem registrar nem exigir status de uso ou publicação. (RF-39, AC 11)
Proof: run behavior | ok 05-arquivos AC 11

**C12** - IF o lote é interrompido após um salvamento THEN a CLI SHALL identificar itens incompletos e manter os arquivos concluídos disponíveis no histórico. (RF-40, AC 12)
Proof: run behavior | ok 05-arquivos AC 12

**C13** - IF um caminho de exclusão resolve para fora da saída configurada THEN a persistência SHALL rejeitar a exclusão. (RNF-06, RNF-10, AC 13)
Proof: run behavior | ok 05-arquivos AC 13

**C14** - WHEN o lote começa na data local de 1 de janeiro de 2027 THEN sua pasta SHALL identificar a semana ISO 2026-W53. (RF-32, AC 14)
Proof: run behavior | ok 05-arquivos AC 14

**C15** - WHEN o autor edita manualmente um Markdown e o reabre no histórico THEN a CLI SHALL exibir o conteúdo atualizado do arquivo. (RF-36, AC 15)
Proof: run behavior | ok 05-arquivos AC 15

**C16** - WHEN o autor retoma um lote parcial THEN a aplicação SHALL processar apenas as pautas pendentes no lote original, preservando inclusive edições manuais dos posts concluídos. (RF-40, AC 16)
Proof: run behavior | ok 05-arquivos AC 16

## Handoff

**Dispatched:** Verificador independente em bed6575. Relatório recebido e correções registradas em `verification.md`.
**Walked:** Histórico e gestão exercitados com lotes e arquivos Markdown reais em diretório temporário.

A gravação de imagens acompanha a entrega posterior da API visual. Tarefas implementadas. Evidências em `proofs.md` e `verification.md`.
