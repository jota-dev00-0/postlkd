# Pautas e rascunhos fundamentados

**Approved**: 2026-12-21 - user: "execute o .specs"

## Problem Statement

O chat produz uma resposta livre para uma pergunta. O autor precisa de um conjunto de pautas sustentadas pelas fontes e de material completo para revisar cada uma.

## Goals

Gerar um post ou um lote semanal com texto, hashtags, prompt visual e fontes.

## Existing Code

`src/core/llm/factory.ts` expõe criação sob demanda e seleção de adaptador. Os tipos e exports em `src/core/llm/{types,index}.ts` e os adaptadores groq, gemini, ollama e openrouter oferecem a base para trocar o modelo de texto. Hoje a factory aceita modelo arbitrário. A geração precisa respeitar habilitação e custo antes da chamada.

`src/core/rag-chain.ts` usa um prompt de pergunta/resposta e devolve string. Reaproveitar a composição independente do provedor e criar contratos para pauta e post. Em `chat.ts`, a resposta e as fontes vão para o console. A geração precisa devolver esses dados à persistência.

## Interaction and Data

Preferências + contexto → plano de pautas com tema, abordagem e fontes → um rascunho por pauta. Cada rascunho contém corpo, hashtags, prompt copiável e referências. Vincular fontes a partir do contexto real registrado pela spec 03. Validar campos obrigatórios antes de entregar o post à spec 05.

## Out of Scope

Publicação automática, agendamento, métricas de alcance e relatos pessoais inventados.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

Proposta delegada: Groq Free com `openai/gpt-oss-20b` como provedor padrão, habilitado pelo autor. O desenho de orçamento, limites e retomada está na [proposta de geração](design.md).

**Open questions:** none.

## User Stories

### P1 — Gerar um post ou um lote semanal com texto, hashtags, prompt visual e fontes

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN o autor aceita a quantidade semanal padrão com fontes suficientes THEN o lote SHALL conter cinco posts. (RF-18)
2. WHEN o autor solicita um único post ou outra quantidade positiva sustentada pelas fontes THEN o lote SHALL conter a quantidade solicitada. (RF-18)
3. WHEN o autor escolhe apresentação de projeto, educativo ou combinação THEN o plano SHALL refletir a modalidade escolhida. (RF-19)
4. WHEN há várias pautas no lote THEN cada pauta SHALL ter tema ou abordagem distinguível das demais e fundamentação nas fontes. (RF-20)
5. WHEN o autor usa vários repositórios THEN o planejador SHALL oferecer distribuição automática ou distribuição por quantidade indicada por repositório. (RF-21)
6. IF as fontes não sustentam relação entre dois projetos THEN o texto SHALL omitir afirmações de vínculo entre eles. (RF-21)
7. WHEN o rascunho é gerado THEN o texto SHALL seguir foco, público, tom, idioma e tamanho escolhidos. (RF-22)
8. WHEN o post é gerado THEN as hashtags SHALL corresponder à pauta e ao público até o máximo configurado, cinco por padrão. (RF-23)
9. O post SHALL omitir promessas de impressões ou alcance decorrentes das hashtags. (RF-23)
10. Cada post SHALL incluir um prompt visual copiável que descreva uma imagem coerente com sua pauta. (RF-24)
11. O rascunho SHALL indicar ao menos um documento recebido como referência, aceitando paráfrases e inferências plausíveis sem exigir citação literal. (RF-25, ajuste posterior solicitado pelo autor)
12. O texto SHALL distinguir explicações gerais das afirmações factuais sobre o projeto. (RF-25)
13. WHEN um rascunho é salvo THEN as fontes do post SHALL identificar arquivos e repositórios utilizados e referenciar os trechos RAG quando identificáveis. (RF-26, RNF-09)
14. IF a quantidade solicitada excede as pautas sustentáveis THEN a CLI SHALL oferecer gerar menos posts ou receber informações adicionais. (RF-27)
15. IF o modelo não é uma opção gratuita habilitada pelo autor THEN o gerador SHALL impedir a chamada. (RNF-01, RF-30)
16. IF o provedor falha ou devolve resposta sem os campos obrigatórios THEN a CLI SHALL identificar a pauta incompleta preservando rascunhos válidos já salvos. (RNF-08, RF-40)
17. WHEN uma solicitação de um único post tem fontes suficientes THEN a geração SHALL devolver o rascunho completo em uma única chamada textual bem-sucedida. (RF-18)
18. WHEN um post é gerado THEN o gerador SHALL obter texto, hashtags e prompt visual na mesma chamada de geração do rascunho. (RF-24)

**Independent Test** — Gerar um lote de cinco pautas com modelo controlado e documentos com fatos conhecidos. Revisar um exemplo de cada modalidade, a distribuição por projeto e a origem de cada afirmação. Com só duas pautas sustentáveis, testar as duas alternativas da CLI. Injetar resposta sem texto e modelo não autorizado.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-18 | 1, 2, 17 |
| RF-19 | 3 |
| RF-20 | 4 |
| RF-21 | 5, 6 |
| RF-22 | 7 |
| RF-23 | 8, 9 |
| RF-24 | 10, 18 |
| RF-25 | 11, 12 |
| RF-26 | 13 |
| RNF-09 | 13 |
| RF-27 | 14 |
| RNF-01 | 15 |
| RF-30 | 15 |
| RNF-08 | 16 |
| RF-40 | 16 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
