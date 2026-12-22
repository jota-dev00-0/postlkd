# Tarefas · Descoberta, proveniência e atualização das fontes

**Status**: Approved
**Approved**: 2026-12-21 - user: "aprovo a execucao, porem commit ao final de cada task, agora execute"
**Build**: `npm run build; npm run typecheck`
**Run behavior**: `node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs`

## Test Coverage Matrix

O manifesto atual fornece build e checagem de tipos. Proposta para aprovação: usar `node:test` e `node:assert/strict` com os módulos compilados. Testes simulam GitHub, Chroma e Groq nas fronteiras necessárias, sem consumir a cota do usuário.

| Camada | Tipo | Cobertura | Arquivo | Comando |
| --- | --- | --- | --- | --- |
| Domínio e adaptadores | Unitário e integração | Um cenário por critério, incluindo limites e falhas | `test/02-fontes.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs` |
| CLI e persistência | Integração | Fluxo do usuário, cancelamento e estado real em diretório temporário | `test/02-fontes.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs` |

## Gate Check Commands

| Gate | Comando |
| --- | --- |
| Build | `npm run build && npm run typecheck` |
| Tarefa | `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs` |

## Execution Plan

### Phase 1: Implementação

```
T1 → T2 → T3
```

## Task Breakdown

### T1: Validar referências e visibilidade GitHub

**What**: Aceitar URLs GitHub e owner/repo, canonicalizar o nome e verificar visibilidade com o cliente existente antes de ler conteúdo.
**Where**: `src/github/repositories.ts`
**Depends on**: None
**Requirement**: RF-07, RNF-08

**Done when**:

- [x] Passam os checks C1, C9, C11 aplicáveis à tarefa, com os testes escritos em `test/02-fontes.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs`

### T2: Descobrir Markdown e preservar origem

**What**: Fixar a revisão, percorrer a árvore da revisão, aplicar exclusões e limites configuráveis e devolver conteúdo com origem. Se a resposta recursiva vier truncada, percorrer as subárvores e sinalizar eventual corte pelo limite local.
**Where**: `src/github/documents.ts`
**Depends on**: T1
**Requirement**: RF-08, RF-09, RF-10, RNF-09, RNF-08

**Done when**:

- [x] Passam os checks C2, C3, C4, C5, C9, C10 aplicáveis à tarefa, com os testes escritos em `test/02-fontes.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs`

### T3: Indexar revisões com identidade estável

**What**: Reutilizar Chroma e embeddings locais. Usar chave estável por repositório, revisão, caminho e trecho. Consultar somente IDs elegíveis para impedir duplicatas, versões obsoletas e fontes cruzadas.
**Where**: `src/core/vectorstore.ts`
**Depends on**: T2
**Requirement**: RF-11, RF-12

**Done when**:

- [x] Passam os checks C6, C7, C8 aplicáveis à tarefa, com os testes escritos em `test/02-fontes.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/02-fontes.test.mjs`

## Checks

**C12** - WHEN `GITHUB_TOKEN` é configurado no `.env` THEN a descoberta SHALL autenticar as chamadas à API do GitHub com esse token sem expô-lo no terminal; o exemplo de ambiente e o guia SHALL explicar como obtê-lo para leitura de repositórios públicos. (RF-41, AC 12)
Proof: run behavior | ok 02-fontes RF-41

**C1** - WHEN o usuário informa URLs GitHub ou identificadores owner/repo THEN a ingestão SHALL identificar cada repositório selecionado. (RF-07, AC 1)
Proof: run behavior | ok 02-fontes AC 01

**C2** - WHEN um repositório contém README.md na raiz e arquivos .md em subpastas THEN a descoberta SHALL incluir todos os elegíveis sem seleção manual de arquivos. (RF-08, AC 2)
Proof: run behavior | ok 02-fontes AC 02

**C3** - WHEN um arquivo excede o tamanho configurado ou está em diretório ignorado THEN a descoberta SHALL informar a exclusão. (RF-09, AC 3)
Proof: run behavior | ok 02-fontes AC 03

**C4** - WHEN a árvore contém mais arquivos elegíveis que a quantidade configurada THEN a descoberta SHALL limitar o resultado e sinalizar truncamento. (RF-09, AC 4)
Proof: run behavior | ok 02-fontes AC 04

**C5** - WHEN um Markdown é lido THEN o resultado SHALL incluir repositório, caminho e revisão ou referência obtida quando disponível. (RF-10, RNF-09, AC 5)
Proof: run behavior | ok 02-fontes AC 05

**C6** - WHEN a consulta se restringe a um subconjunto do índice THEN cada trecho devolvido SHALL pertencer a um documento desse subconjunto e identificar sua origem. (RF-11, AC 6)
Proof: run behavior | ok 02-fontes AC 06

**C7** - WHEN a mesma revisão é reindexada THEN o número de trechos consultáveis dessa revisão SHALL permanecer igual. (RF-12, AC 7)
Proof: run behavior | ok 02-fontes AC 07

**C8** - WHEN um documento muda ou desaparece na revisão processada THEN a consulta à nova revisão SHALL excluir os trechos obsoletos. (RF-12, AC 8)
Proof: run behavior | ok 02-fontes AC 08

**C9** - IF o repositório está inacessível, a cota de leitura se esgota ou a rede falha THEN a CLI SHALL identificar a fonte e o motivo da leitura incompleta. (RNF-08, AC 9)
Proof: run behavior | ok 02-fontes AC 09

**C10** - IF a descoberta termina sem Markdown elegível THEN a CLI SHALL informar a ausência de fontes para geração. (RNF-08, AC 10)
Proof: run behavior | ok 02-fontes AC 10

**C11** - IF o repositório é privado ou não é possível confirmar que é público THEN a descoberta SHALL informar que a fonte não está disponível para este lote sem ler nem indexar seu conteúdo. (RF-07, AC 11)
Proof: run behavior | ok 02-fontes AC 11

## Handoff

**Dispatched:** Verificador independente em bed6575. Relatório recebido e correções registradas em `verification.md`.
**Walked:** Árvore GitHub simulada com subpastas, exclusões e revisões. Cliente Chroma real verificado com embeddings determinísticos.

Tarefas implementadas. Evidências em `proofs.md` e `verification.md`.
