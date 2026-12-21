# Tarefas · CLI, configuração e comandos diretos

**Status**: Approved
**Approved**: 2026-12-21 - user: "aprovo a execucao, porem commit ao final de cada task, agora execute"
**Build**: `npm run build; npm run typecheck`
**Run behavior**: `node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

## Test Coverage Matrix

O manifesto atual fornece build e checagem de tipos. Proposta para aprovação: usar `node:test` e `node:assert/strict` com os módulos compilados. Testes simulam GitHub, Chroma e Groq nas fronteiras necessárias, sem consumir a cota do usuário.

| Camada | Tipo | Cobertura | Arquivo | Comando |
| --- | --- | --- | --- | --- |
| Domínio e adaptadores | Unitário e integração | Um cenário por critério, incluindo limites e falhas | `test/01-cli.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs` |
| CLI e persistência | Integração | Fluxo do usuário, cancelamento e estado real em diretório temporário | `test/01-cli.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs` |

## Gate Check Commands

| Gate | Comando |
| --- | --- |
| Build | `npm run build && npm run typecheck` |
| Tarefa | `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs` |

## Execution Plan

### Phase 1: Implementação

```
T1 → T2 → T3 → T4 → T5
```

## Task Breakdown

### T1: Registrar o executável postlkd

**What**: Expor dist/index.js como postlkd e atualizar os metadados correspondentes do lockfile.
**Where**: `package.json`
**Depends on**: None
**Requirement**: RF-02

**Done when**:

- [x] Passam os checks C2, C11 aplicáveis à tarefa, com os testes escritos em `test/01-cli.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

### T2: Salvar preferências reutilizáveis

**What**: Ler e salvar preferências locais validadas sem persistir credenciais.
**Where**: `src/config/preferences.ts`
**Depends on**: T1
**Requirement**: RF-04

**Done when**:

- [x] Passam os checks C4 aplicáveis à tarefa, com os testes escritos em `test/01-cli.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

### T3: Criar a navegação de terminal

**What**: Usar readline para navegar pelas cinco opções, cancelar com segurança e formatar a saída conforme as capacidades do terminal.
**Where**: `src/cli/menu.ts`
**Depends on**: T2
**Requirement**: RF-01, RF-05, RNF-02, RNF-03

**Done when**:

- [x] Passam os checks C1, C5, C7, C8 aplicáveis à tarefa, com os testes escritos em `test/01-cli.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

### T4: Guiar a criação de um lote

**What**: Revisar as opções do lote, solicitar consentimento para Groq e exibir progresso e erros redigidos ao chamar o orquestrador. Depende de 04-posts T4 e 05-arquivos T3.
**Where**: `src/cli/create.ts`
**Depends on**: T3
**Requirement**: RF-03, RF-05, RF-06, RF-04, RNF-05, RNF-04

**Done when**:

- [x] Passam os checks C3, C5, C6, C9, C10 aplicáveis à tarefa, com os testes escritos em `test/01-cli.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

### T5: Ligar menu e subcomandos ao binário

**What**: Registrar o nome e a ajuda no Commander, preservar readme, ask e providers e ligar o menu, criação e histórico. Executar após 05-arquivos T5.
**Where**: `src/index.ts`
**Depends on**: T4
**Requirement**: RF-01, RF-02

**Done when**:

- [x] Passam os checks C1, C2, C11 aplicáveis à tarefa, com os testes escritos em `test/01-cli.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/01-cli.test.mjs`

## Checks

**C1** - WHEN o usuário inicia a CLI sem argumentos em terminal interativo THEN a CLI SHALL oferecer escolhas navegáveis de criação, consulta de lotes, gestão de conteúdos, configurações e ajuda. (RF-01, AC 1)
Proof: run behavior | ok 01-cli AC 01

**C2** - WHEN o usuário solicita --help THEN a CLI SHALL mostrar comandos diretos, opções, exemplos de execução e instruções de configuração. (RF-02, AC 2)
Proof: run behavior | ok 01-cli AC 02

**C3** - WHEN o usuário inicia uma criação THEN o assistente SHALL permitir revisar fontes, quantidade, tipo, público, tom, idioma, tamanho, foco e modo visual disponível (somente prompt no MVP) antes da geração. (RF-03, AC 3)
Proof: run behavior | ok 01-cli AC 03

**C4** - WHEN o usuário salva ou edita preferências THEN a próxima criação SHALL oferecer os valores salvos de idioma, tom, público, provedor e imagem. (RF-04, AC 4)
Proof: run behavior | ok 01-cli AC 04

**C5** - WHEN o usuário cancela a criação THEN a CLI SHALL preservar os resultados já salvos. (RF-05, AC 5)
Proof: run behavior | ok 01-cli AC 05

**C6** - WHEN o processamento avança THEN a CLI SHALL indicar a etapa atual e identificar a estratégia de contexto assim que ela for escolhida. (RF-06, AC 6)
Proof: run behavior | ok 01-cli AC 06

**C7** - WHEN o terminal suporta formatação THEN a CLI SHALL distinguir opções, grupos e progresso por rótulos, espaçamento, caixas e cores. (RNF-02, AC 7)
Proof: run behavior | ok 01-cli AC 07

**C8** - WHEN o terminal tem largura reduzida ou opera sem cor THEN as escolhas e mensagens SHALL permanecer legíveis e acionáveis. (RNF-03, AC 8)
Proof: run behavior | ok 01-cli AC 08

**C9** - IF uma chamada externa falha THEN a CLI SHALL identificar a etapa e a causa sem imprimir textos das fontes, tokens ou chaves no diagnóstico. (RF-04, RNF-05, AC 9)
Proof: run behavior | ok 01-cli AC 09

**C10** - A aplicação SHALL permitir testar interface, ingestão, seleção de contexto, recuperação, geração, provedores e persistência isoladamente. (RNF-04, AC 10)
Proof: run behavior | ok 01-cli AC 10

**C11** - WHEN o usuário executa `postlkd readme`, `postlkd ask` ou `postlkd providers` com argumentos válidos THEN a CLI SHALL encaminhar a solicitação ao respectivo comando existente. (RF-02, AC 11)
Proof: run behavior | ok 01-cli AC 11

## Handoff

**Dispatched:** Verificador independente em bed6575. Relatório recebido e correções registradas em `verification.md`.
**Walked:** Menu real no terminal, abertura do assistente, cancelamento e saída. Os testes exercitam ajuda e ações sem consumir cota.

Tarefas implementadas. Evidências em `proofs.md` e `verification.md`.
