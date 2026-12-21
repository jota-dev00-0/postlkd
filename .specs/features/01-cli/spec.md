# CLI, configuração e comandos diretos

**Approved**: 2026-12-21 - user: "execute o .specs"

## Problem Statement

O executável atual permite buscar um README e fazer perguntas. A geração semanal precisa guiar o usuário da escolha das fontes até a revisão do lote.

## Goals

Iniciar uma criação guiada e reutilizar as preferências na sessão seguinte.

## Existing Code

O binário `ghdoc` aponta para `dist/index.js` em `package.json`. O registro de comandos em `src/index.ts` já usa Commander. Os módulos `src/cli/readme.ts`, `ask.ts` e `providers.ts` fornecem exemplos de ajuda, seleção de modelo e consulta de provedores. O comando de README imprime o texto integral de cada trecho. A nova interface precisa apresentar progresso sem revelar o documento nos logs.

`src/config/config.ts` carrega configurações de ambiente com dotenv. A escolha padrão atual é Groq. A presença de uma chave ou de um modelo em `freeModels` não estabelece autorização de uso. Preservar os avisos MIT de `LICENSE` nas distribuições do fork.

## Interaction and Data

Menu → criar, consultar, gerenciar, configurar ou obter ajuda. O assistente entrega fontes e preferências efetivas ao planejador. A configuração persistida contém escolhas reutilizáveis. Credenciais ficam no mecanismo de configuração de segredos. As funções de domínio precisam ser exercitáveis sem uma sessão de terminal.

## Out of Scope

Interface web, aplicativo móvel e API do produto.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

O nome público é Postlkd. O executável usa a grafia minúscula do projeto, `postlkd`. O pacote deve expor o binário, e o Commander, os exemplos e a ajuda devem usar o mesmo nome.

**Open questions:** none.

## User Stories

### P1 — Iniciar uma criação guiada e reutilizar as preferências na sessão seguinte

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN o usuário inicia a CLI sem argumentos em terminal interativo THEN a CLI SHALL oferecer escolhas navegáveis de criação, consulta de lotes, gestão de conteúdos, configurações e ajuda. (RF-01)
2. WHEN o usuário solicita --help THEN a CLI SHALL mostrar comandos diretos, opções, exemplos de execução e instruções de configuração. (RF-02)
3. WHEN o usuário inicia uma criação THEN o assistente SHALL permitir revisar fontes, quantidade, tipo, público, tom, idioma, tamanho, foco e modo visual disponível (somente prompt no MVP) antes da geração. (RF-03)
4. WHEN o usuário salva ou edita preferências THEN a próxima criação SHALL oferecer os valores salvos de idioma, tom, público, provedor e imagem. (RF-04)
5. WHEN o usuário cancela a criação THEN a CLI SHALL preservar os resultados já salvos. (RF-05)
6. WHEN o processamento avança THEN a CLI SHALL indicar a etapa atual e identificar a estratégia de contexto assim que ela for escolhida. (RF-06)
7. WHEN o terminal suporta formatação THEN a CLI SHALL distinguir opções, grupos e progresso por rótulos, espaçamento, caixas e cores. (RNF-02)
8. WHEN o terminal tem largura reduzida ou opera sem cor THEN as escolhas e mensagens SHALL permanecer legíveis e acionáveis. (RNF-03)
9. IF uma chamada externa falha THEN a CLI SHALL identificar a etapa e a causa sem imprimir textos das fontes, tokens ou chaves no diagnóstico. (RF-04, RNF-05)
10. A aplicação SHALL permitir testar interface, ingestão, seleção de contexto, recuperação, geração, provedores e persistência isoladamente. (RNF-04)
11. WHEN o usuário executa `postlkd readme`, `postlkd ask` ou `postlkd providers` com argumentos válidos THEN a CLI SHALL encaminhar a solicitação ao respectivo comando existente. (RF-02)

**Independent Test** — Abrir a CLI por seu binário, percorrer os cinco destinos e executar a ajuda como comando direto. Alterar idioma, encerrar, reabrir e cancelar a segunda criação. Repetir sem cores e com janela estreita. Simular erro contendo um token fictício e conferir stdout e stderr.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-01 | 1 |
| RF-02 | 2, 11 |
| RF-03 | 3 |
| RF-04 | 4, 9 |
| RF-05 | 5 |
| RF-06 | 6 |
| RNF-02 | 7 |
| RNF-03 | 8 |
| RNF-05 | 9 |
| RNF-04 | 10 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
