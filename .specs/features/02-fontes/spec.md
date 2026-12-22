# Descoberta, proveniência e atualização das fontes

**Approved**: 2026-12-21 - user: "execute o .specs"

**Change request**: 2026-12-21 - user: "Como posso obter esse token do GitHub? E além do mais, adicione isso no .env.example, pois eu preciso disso. E isso entra como requisito funcional a partir de agora"

## Problem Statement

O cliente atual lê um único README. Uma pauta pode depender de vários arquivos com nomes iguais em projetos diferentes.

## Goals

Identificar todos os Markdown elegíveis e preservar a identidade de cada documento.

## Existing Code

`src/github/client.ts` já configura Axios para GitHub, resposta raw e token opcional. `src/github/insume.ts` lê o endpoint de README e entende texto ou conteúdo em base64. Adaptar a leitura por caminho e solicitar a representação adequada à listagem. `Readme` em `src/types/index.ts` guarda somente o texto. `processContent` em `src/github/processContent.ts` combina busca, divisão e gravação. Separar a descoberta da indexação para o modo direto consumir o mesmo conjunto.

## Interaction and Data

Entrada: uma ou mais referências de repositório e limites de arquivos/bytes. Resultado: documentos com repositório, caminho relativo, referência/revisão quando disponível e Markdown. A descoberta também informa exclusões, limites e falhas. Essa identidade acompanha o texto ao ser dividido e é usada para substituir versões no índice.

## Out of Scope

Leitura obrigatória de código-fonte, sites externos e formatos diferentes de Markdown.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

O MVP aceita somente repositórios públicos. O token opcional do cliente GitHub pode ampliar a cota de leitura. Mesmo com token que conceda acesso privado, verificar a visibilidade antes de ler a árvore ou o Markdown. Acesso a repositórios privados fica para uma etapa posterior.

**Open questions:** none.

## User Stories

### P1 — Identificar todos os Markdown elegíveis e preservar a identidade de cada documento

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN o usuário informa URLs GitHub ou identificadores owner/repo THEN a ingestão SHALL identificar cada repositório selecionado. (RF-07)
2. WHEN um repositório contém README.md na raiz e arquivos .md em subpastas THEN a descoberta SHALL incluir todos os elegíveis sem seleção manual de arquivos. (RF-08)
3. WHEN um arquivo excede o tamanho configurado ou está em diretório ignorado THEN a descoberta SHALL informar a exclusão. (RF-09)
4. WHEN a árvore contém mais arquivos elegíveis que a quantidade configurada THEN a descoberta SHALL limitar o resultado e sinalizar truncamento. (RF-09)
5. WHEN um Markdown é lido THEN o resultado SHALL incluir repositório, caminho e revisão ou referência obtida quando disponível. (RF-10, RNF-09)
6. WHEN a consulta se restringe a um subconjunto do índice THEN cada trecho devolvido SHALL pertencer a um documento desse subconjunto e identificar sua origem. (RF-11)
7. WHEN a mesma revisão é reindexada THEN o número de trechos consultáveis dessa revisão SHALL permanecer igual. (RF-12)
8. WHEN um documento muda ou desaparece na revisão processada THEN a consulta à nova revisão SHALL excluir os trechos obsoletos. (RF-12)
9. IF o repositório está inacessível, a cota de leitura se esgota ou a rede falha THEN a CLI SHALL identificar a fonte e o motivo da leitura incompleta. (RNF-08)
10. IF a descoberta termina sem Markdown elegível THEN a CLI SHALL informar a ausência de fontes para geração. (RNF-08)
11. IF o repositório é privado ou não é possível confirmar que é público THEN a descoberta SHALL informar que a fonte não está disponível para este lote sem ler nem indexar seu conteúdo. (RF-07)
12. WHEN `GITHUB_TOKEN` é configurado no `.env` THEN a descoberta SHALL autenticar as chamadas à API do GitHub com esse token sem expô-lo no terminal; o exemplo de ambiente e o guia SHALL explicar como obtê-lo para leitura de repositórios públicos. (RF-41, requisito posterior solicitado pelo autor)

**Independent Test** — Simular dois repositórios com docs/uso.md de conteúdos distintos, um README.md e um arquivo ignorado. Exercitar o último arquivo permitido, um excedente e um acima do limite de bytes. Reprocessar a mesma revisão, depois uma revisão com remoção e alteração. Comparar resultados por repositório e revisão.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-07 | 1, 11 |
| RF-08 | 2 |
| RF-09 | 3, 4 |
| RF-10 | 5 |
| RNF-09 | 5 |
| RF-11 | 6 |
| RF-12 | 7, 8 |
| RNF-08 | 9, 10 |
| RF-41 | 12 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
