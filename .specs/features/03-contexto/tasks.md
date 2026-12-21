# Tarefas · Orçamento do modelo e seleção entre direct e rag

**Status**: Approved
**Approved**: 2026-12-21 - user: "aprovo a execucao, porem commit ao final de cada task, agora execute"
**Build**: `npm run build; npm run typecheck`
**Run behavior**: `node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs`

## Test Coverage Matrix

O manifesto atual fornece build e checagem de tipos. Proposta para aprovação: usar `node:test` e `node:assert/strict` com os módulos compilados. Testes simulam GitHub, Chroma e Groq nas fronteiras necessárias, sem consumir a cota do usuário.

| Camada | Tipo | Cobertura | Arquivo | Comando |
| --- | --- | --- | --- | --- |
| Domínio e adaptadores | Unitário e integração | Um cenário por critério, incluindo limites e falhas | `test/03-contexto.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs` |
| CLI e persistência | Integração | Fluxo do usuário, cancelamento e estado real em diretório temporário | `test/03-contexto.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs` |

## Gate Check Commands

| Gate | Comando |
| --- | --- |
| Build | `npm run build && npm run typecheck` |
| Tarefa | `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs` |

## Execution Plan

### Phase 1: Implementação

```
T1 → T2 → T3
```

## Task Breakdown

### T1: Calcular o saldo de tokens da chamada

**What**: Reservar a resposta e contabilizar as instruções e preferências. Aplicar teto configurável e informar quando usar estimativa conservadora.
**Where**: `src/core/context-budget.ts`
**Depends on**: None
**Requirement**: RF-13, RF-17

**Done when**:

- [x] Passam os checks C1, C7 aplicáveis à tarefa, com os testes escritos em `test/03-contexto.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs`

### T2: Preparar contexto direto ou recuperado

**What**: Usar documentos completos no saldo e recuperar por escopo da pauta acima dele. Devolver modo e referências enviadas, excluir credenciais e traduzir indisponibilidade do Chroma. Depende de 02-fontes T3.
**Where**: `src/core/post-context.ts`
**Depends on**: T1
**Requirement**: RF-14, RF-15, RF-11, RNF-10, RF-16, RNF-08, RNF-07

**Done when**:

- [x] Passam os checks C2, C3, C4, C5, C6, C9, C11 aplicáveis à tarefa, com os testes escritos em `test/03-contexto.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs`

### T3: Controlar o envio externo do contexto

**What**: Exigir consentimento antes de enviar, usar o perfil Groq Free com GPT OSS 20B e classificar erros de contexto sem alterar a persistência.
**Where**: `src/core/llm/post-provider.ts`
**Depends on**: T2
**Requirement**: RF-17, RF-40, RNF-07

**Done when**:

- [x] Passam os checks C8, C10 aplicáveis à tarefa, com os testes escritos em `test/03-contexto.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/03-contexto.test.mjs`

## Checks

**C1** - WHEN o seletor recebe documentos e modelo THEN o saldo calculado SHALL descontar instruções, preferências e resposta da janela do modelo escolhido. (RF-13, AC 1)
Proof: run behavior | ok 03-contexto AC 01

**C2** - IF o custo dos documentos é menor ou igual ao saldo THEN o sistema SHALL enviar os documentos completos em modo direct sem depender de Chroma ou de embeddings. (RF-14, AC 2)
Proof: run behavior | ok 03-contexto AC 02

**C3** - IF o custo excede o saldo THEN o sistema SHALL usar o índice para recuperar contexto pertinente ao planejamento e a cada pauta dentro do saldo da chamada. (RF-15, AC 3)
Proof: run behavior | ok 03-contexto AC 03

**C4** - WHEN o recuperador recebe o escopo de uma pauta THEN a seleção SHALL excluir documentos de outros escopos mesmo quando têm maior similaridade. (RF-11, RNF-10, AC 4)
Proof: run behavior | ok 03-contexto AC 04

**C5** - WHEN a estratégia é selecionada THEN a CLI SHALL mostrar direct ou rag. (RF-16, AC 5)
Proof: run behavior | ok 03-contexto AC 05

**C6** - WHEN o contexto é entregue ao modelo THEN o sistema SHALL registrar os arquivos e, no modo rag, os trechos efetivamente entregues. (RF-16, AC 6)
Proof: run behavior | ok 03-contexto AC 06

**C7** - IF a capacidade do modelo não tem estimativa confiável THEN a CLI SHALL informar o uso de um limite conservador configurável. (RF-17, AC 7)
Proof: run behavior | ok 03-contexto AC 07

**C8** - IF o provedor rejeita o tamanho do contexto THEN a CLI SHALL identificar o item afetado preservando os posts já salvos. (RF-17, RF-40, AC 8)
Proof: run behavior | ok 03-contexto AC 08

**C9** - IF Chroma está indisponível durante o modo rag THEN a CLI SHALL informar a falha na recuperação sem apresentar o item como concluído. (RNF-08, AC 9)
Proof: run behavior | ok 03-contexto AC 09

**C10** - WHEN uma geração requer envio de documentos a um provedor externo THEN a CLI SHALL avisar antes do envio que o conteúdo sairá da máquina. (RNF-07, AC 10)
Proof: run behavior | ok 03-contexto AC 10

**C11** - O contexto enviado SHALL excluir credenciais do GitHub e outros segredos. (RNF-07, AC 11)
Proof: run behavior | ok 03-contexto AC 11

## Handoff

**Dispatched:** Verificador independente em bed6575. Relatório recebido e correções registradas em `verification.md`.
**Walked:** Envio simulado testado dos dois lados do orçamento e na igualdade.

Tarefas implementadas. Evidências em `proofs.md` e `verification.md`.
