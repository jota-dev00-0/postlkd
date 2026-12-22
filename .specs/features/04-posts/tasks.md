# Tarefas · Pautas e rascunhos fundamentados

**Status**: Approved
**Approved**: 2026-12-21 - user: "aprovo a execucao, porem commit ao final de cada task, agora execute"
**Build**: `npm run build; npm run typecheck`
**Run behavior**: `node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs`

## Test Coverage Matrix

O manifesto atual fornece build e checagem de tipos. Proposta para aprovação: usar `node:test` e `node:assert/strict` com os módulos compilados. Testes simulam GitHub, Chroma e Groq nas fronteiras necessárias, sem consumir a cota do usuário.

| Camada | Tipo | Cobertura | Arquivo | Comando |
| --- | --- | --- | --- | --- |
| Domínio e adaptadores | Unitário e integração | Um cenário por critério, incluindo limites e falhas | `test/04-posts.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs` |
| CLI e persistência | Integração | Fluxo do usuário, cancelamento e estado real em diretório temporário | `test/04-posts.test.mjs` | `node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs` |

## Gate Check Commands

| Gate | Comando |
| --- | --- |
| Build | `npm run build && npm run typecheck` |
| Tarefa | `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs` |

## Execution Plan

### Phase 1: Implementação

```
T1 → T2 → T3 → T4
```

## Task Breakdown

### T1: Planejar pautas fundamentadas

**What**: Gerar plano validado com pauta distinta, modalidade escolhida e distribuição por origem. Devolver insuficiência separadamente. Depende de 03-contexto T2 e T3.
**Where**: `src/core/post-planner.ts`
**Depends on**: None
**Requirement**: RF-18, RF-19, RF-20, RF-21, RF-27

**Done when**:

- [x] Passam os checks C1, C2, C3, C4, C5, C14 aplicáveis à tarefa, com os testes escritos em `test/04-posts.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs`

### T2: Gerar um rascunho completo por chamada

**What**: Usar o adaptador Groq, validar o resultado, associar as referências fornecidas e entregar texto, hashtags e prompt visual juntos. No post avulso, escolher a pauta na mesma chamada.
**Where**: `src/core/post-draft.ts`
**Depends on**: T1
**Requirement**: RF-21, RF-22, RF-23, RF-24, RF-25, RF-26, RNF-09, RF-18

**Done when**:

- [x] Passam os checks C6, C7, C8, C9, C10, C11, C12, C13, C17, C18 aplicáveis à tarefa, com os testes escritos em `test/04-posts.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs`

### T3: Aplicar as condições do plano gratuito

**What**: Verificar seleção e habilitação antes da chamada, limitar a saída e traduzir erro de cota ou resposta inválida sem reenviar ou trocar de provedor.
**Where**: `src/core/llm/groq.ts`
**Depends on**: T2
**Requirement**: RNF-01, RF-30, RNF-08, RF-40

**Done when**:

- [x] Passam os checks C15, C16 aplicáveis à tarefa, com os testes escritos em `test/04-posts.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs`

### T4: Orquestrar criação e retomada

**What**: Salvar o plano e cada post válido antes do próximo. Retomar pendências sem modificar rascunhos anteriores. Depende de 05-arquivos T3.
**Where**: `src/core/post-batch.ts`
**Depends on**: T3
**Requirement**: RF-18, RF-26, RNF-09, RF-27, RNF-08, RF-40, RF-24

**Done when**:

- [x] Passam os checks C1, C2, C13, C14, C16, C17, C18 e C19 aplicáveis à tarefa, com os testes escritos em `test/04-posts.test.mjs` junto com a mudança.
- [x] Passa `npm run build && npm run typecheck` e os testes dos comportamentos implementados até esta tarefa.

**Tests**: unit and integration
**Gate**: `npm run build && npm run typecheck && node --test --experimental-test-isolation=none --test-reporter=tap test/04-posts.test.mjs`

## Checks

**C1** - WHEN o autor aceita a quantidade semanal padrão com fontes suficientes THEN o lote SHALL conter cinco posts. (RF-18, AC 1)
Proof: run behavior | ok 04-posts AC 01

**C2** - WHEN o autor solicita um único post ou outra quantidade positiva sustentada pelas fontes THEN o lote SHALL conter a quantidade solicitada. (RF-18, AC 2)
Proof: run behavior | ok 04-posts AC 02

**C3** - WHEN o autor escolhe apresentação de projeto, educativo ou combinação THEN o plano SHALL refletir a modalidade escolhida. (RF-19, AC 3)
Proof: run behavior | ok 04-posts AC 03

**C4** - WHEN há várias pautas no lote THEN cada pauta SHALL ter tema ou abordagem distinguível das demais e fundamentação nas fontes. (RF-20, AC 4)
Proof: run behavior | ok 04-posts AC 04

**C5** - WHEN o autor usa vários repositórios THEN o planejador SHALL oferecer distribuição automática ou distribuição por quantidade indicada por repositório. (RF-21, AC 5)
Proof: run behavior | ok 04-posts AC 05

**C6** - IF as fontes não sustentam relação entre dois projetos THEN o texto SHALL omitir afirmações de vínculo entre eles. (RF-21, AC 6)
Proof: run behavior | ok 04-posts AC 06

**C7** - WHEN o rascunho é gerado THEN o texto SHALL seguir foco, público, tom, idioma e tamanho escolhidos. (RF-22, AC 7)
Proof: run behavior | ok 04-posts AC 07

**C8** - WHEN o post é gerado THEN as hashtags SHALL corresponder à pauta e ao público até o máximo configurado, cinco por padrão. (RF-23, AC 8)
Proof: run behavior | ok 04-posts AC 08

**C9** - O post SHALL omitir promessas de impressões ou alcance decorrentes das hashtags. (RF-23, AC 9)
Proof: run behavior | ok 04-posts AC 09

**C10** - Cada post SHALL incluir um prompt visual copiável que descreva uma imagem coerente com sua pauta. (RF-24, AC 10)
Proof: run behavior | ok 04-posts AC 10

**C11** - O rascunho SHALL indicar ao menos um documento recebido como referência, aceitando paráfrases e inferências plausíveis sem exigir citação literal. (RF-25, AC 11, ajuste posterior solicitado pelo autor)
Proof: run behavior | ok 04-posts AC 11

**C12** - O texto SHALL distinguir explicações gerais das afirmações factuais sobre o projeto. (RF-25, AC 12)
Proof: run behavior | ok 04-posts AC 12

**C13** - WHEN um rascunho é salvo THEN as fontes do post SHALL identificar arquivos e repositórios utilizados e referenciar os trechos RAG quando identificáveis. (RF-26, RNF-09, AC 13)
Proof: run behavior | ok 04-posts AC 13

**C14** - IF a quantidade solicitada excede as pautas sustentáveis THEN a CLI SHALL oferecer gerar menos posts ou receber informações adicionais. (RF-27, AC 14)
Proof: run behavior | ok 04-posts AC 14

**C15** - IF o modelo não é uma opção gratuita habilitada pelo autor THEN o gerador SHALL impedir a chamada. (RNF-01, RF-30, AC 15)
Proof: run behavior | ok 04-posts AC 15

**C16** - IF o provedor falha ou devolve resposta sem os campos obrigatórios THEN a CLI SHALL identificar a pauta incompleta preservando rascunhos válidos já salvos. (RNF-08, RF-40, AC 16)
Proof: run behavior | ok 04-posts AC 16

**C17** - WHEN uma solicitação de um único post tem fontes suficientes THEN a geração SHALL devolver o rascunho completo em uma única chamada textual bem-sucedida. (RF-18, AC 17)
Proof: run behavior | ok 04-posts AC 17

**C18** - WHEN um post é gerado THEN o gerador SHALL obter texto, hashtags e prompt visual na mesma chamada de geração do rascunho. (RF-24, AC 18)
Proof: run behavior | ok 04-posts AC 18

**C19** - O prompt visual aparece no post salvo e a geração não chama API de imagem (RF-28, 06-imagens AC 1)
Proof: run behavior | ok 04-posts AC 19

## Handoff

**Dispatched:** Verificador independente em bed6575. Relatório recebido e correções registradas em `verification.md`.
**Walked:** Geração simulada de um post, lote completo e retomada após falha.

Tarefas implementadas. Evidências em `proofs.md` e `verification.md`.
