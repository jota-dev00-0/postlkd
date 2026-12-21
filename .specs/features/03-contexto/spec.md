# Orçamento do modelo e seleção entre direct e rag

**Approved**: 2026-12-21 - user: "execute o .specs"

## Problem Statement

A ingestão atual sempre indexa o README. A recuperação global pode trazer informações de outro projeto e a consulta não considera o espaço necessário para a resposta.

## Goals

Fornecer ao modelo somente as fontes pertinentes, dentro do orçamento de cada chamada.

## Existing Code

`src/core/chat.ts` constrói um retriever global com `k: 4`. `src/github/processContent.ts` divide em 500 caracteres com sobreposição de 75 e chama `addDocuments` com uma string de origem, sem IDs explícitos. Esses parâmetros descrevem o fork. O produto precisa decidir o modo antes de indexar, aplicar o escopo na recuperação e suportar reindexação.

Reaproveitar `src/core/embeddings.ts` (Xenova/all-MiniLM-L6-v2) e `getVectorStore` em `src/core/vectorstore.ts` no ramo RAG. O Compose fornece `chroma`, porta 8000 e dados em `./chroma-data:/data`. A configuração usa `CHROMA_URL` e `CHROMA_COLLECTION` (padrão `first-rag`). Entradas antigas que só contêm `metadata.source` precisam ser excluídas das consultas que exigem proveniência estruturada ou reindexadas das fontes selecionadas.

## Interaction and Data

Saldo de entrada = janela do modelo menos instruções, preferências e reserva de resposta. Comparar com o custo estimado dos documentos incluindo suas referências. Para cada chamada, entregar estratégia, contexto e lista de fontes efetivamente enviadas. Recuperar para o plano e novamente para cada pauta com o escopo correspondente.

## Out of Scope

Indexação obrigatória no modo direto e consulta indistinta a toda a coleção.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

O usuário delegou o orçamento técnico. A proposta de geração usa limites locais por chamada e respeita a janela efetiva do modelo. Os critérios direct/rag valem também para o perfil econômico. Ver [proposta de geração](../04-posts/design.md).

**Open questions:** none.

## User Stories

### P1 — Fornecer ao modelo somente as fontes pertinentes, dentro do orçamento de cada chamada

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN o seletor recebe documentos e modelo THEN o saldo calculado SHALL descontar instruções, preferências e resposta da janela do modelo escolhido. (RF-13)
2. IF o custo dos documentos é menor ou igual ao saldo THEN o sistema SHALL enviar os documentos completos em modo direct sem depender de Chroma ou de embeddings. (RF-14)
3. IF o custo excede o saldo THEN o sistema SHALL usar o índice para recuperar contexto pertinente ao planejamento e a cada pauta dentro do saldo da chamada. (RF-15)
4. WHEN o recuperador recebe o escopo de uma pauta THEN a seleção SHALL excluir documentos de outros escopos mesmo quando têm maior similaridade. (RF-11, RNF-10)
5. WHEN a estratégia é selecionada THEN a CLI SHALL mostrar direct ou rag. (RF-16)
6. WHEN o contexto é entregue ao modelo THEN o sistema SHALL registrar os arquivos e, no modo rag, os trechos efetivamente entregues. (RF-16)
7. IF a capacidade do modelo não tem estimativa confiável THEN a CLI SHALL informar o uso de um limite conservador configurável. (RF-17)
8. IF o provedor rejeita o tamanho do contexto THEN a CLI SHALL identificar o item afetado preservando os posts já salvos. (RF-17, RF-40)
9. IF Chroma está indisponível durante o modo rag THEN a CLI SHALL informar a falha na recuperação sem apresentar o item como concluído. (RNF-08)
10. WHEN uma geração requer envio de documentos a um provedor externo THEN a CLI SHALL avisar antes do envio que o conteúdo sairá da máquina. (RNF-07)
11. O contexto enviado SHALL excluir credenciais do GitHub e outros segredos. (RNF-07)

**Independent Test** — Fixar saldo em 100 tokens e testar estimativas de 99, 100 e 101. Nos dois primeiros casos, desligar Chroma e inspecionar a entrada integral do modelo. No terceiro, indexar dois documentos quase idênticos de projetos distintos e verificar as fontes do plano e de cada pauta. Simular coleção antiga, provedor sem janela conhecida e erro de contexto.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-13 | 1 |
| RF-14 | 2 |
| RF-15 | 3 |
| RF-11 | 4 |
| RNF-10 | 4 |
| RF-16 | 5, 6 |
| RF-17 | 7, 8 |
| RF-40 | 8 |
| RNF-08 | 9 |
| RNF-07 | 10, 11 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
