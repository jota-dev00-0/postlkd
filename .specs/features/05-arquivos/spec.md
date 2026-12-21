# Arquivos semanais, histórico e exclusão

**Approved**: 2026-12-21 - user: "execute o .specs"

## Problem Statement

Chroma preserva vetores para consulta. O autor precisa abrir e editar cada rascunho em Markdown, inclusive se a geração terminar pela metade.

## Goals

Consultar e gerenciar lotes locais preservando arquivos de outros posts e lotes.

## Existing Code

`src/core/chat.ts` imprime o resultado e não persiste posts. A seleção de comandos em `src/index.ts` pode receber o histórico e as ações de gestão. A pasta de dados de Chroma declarada no Compose pertence ao índice. A saída semanal tem ciclo de vida próprio e deve ser acessível com o serviço desligado.

## Interaction and Data

A associação de imagens aplica-se à etapa posterior de API visual. Post válido → arquivo em output/post-{week}/content/ ou pasta distinta da mesma semana. Associar a imagem ao mesmo post pelo nome. No histórico: escolher lote, examinar post, selecionar alvos, visualizar prévia e confirmar ou cancelar. A operação de exclusão usa a raiz de saída configurada como limite.

## Out of Scope

Status de publicado/usado, métricas e limpeza automática por idade.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

O lote usa ano e semana ISO no fuso local da máquina na criação. O autor edita os arquivos em seu editor. Uma retomada usa o identificador original do lote e processa somente pendências, mesmo após a virada da semana.

**Open questions:** none.

## User Stories

### P1 — Consultar e gerenciar lotes locais preservando arquivos de outros posts e lotes

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN um post termina com sucesso THEN a persistência SHALL salvar imediatamente seu próprio Markdown em content/ do lote semanal. (RF-32)
2. O Markdown salvo SHALL conter texto, hashtags, prompt de imagem e fontes daquele post. (RF-33)
3. WHEN uma imagem válida é recebida THEN a persistência SHALL gravá-la na mesma pasta com o nome-base do post e a extensão correspondente ao formato real. (RF-34)
4. WHEN duas criações reservam um lote na mesma semana THEN cada criação SHALL obter uma pasta distinta sem alterar conteúdo anterior. (RF-35, RNF-06)
5. WHEN o usuário consulta o histórico THEN a CLI SHALL listar lotes e permitir abrir um lote e visualizar cada post nele salvo. (RF-36)
6. WHEN o usuário seleciona um ou mais posts para remoção THEN a CLI SHALL mostrar os textos e imagens associados e solicitar confirmação. (RF-37)
7. WHEN o usuário confirma a remoção dos posts selecionados THEN a persistência SHALL remover apenas os arquivos associados à seleção exibida. (RF-37)
8. WHEN o usuário pede a remoção de um lote THEN a CLI SHALL exibir o alvo e solicitar confirmação. (RF-38)
9. WHEN o usuário confirma a remoção do lote THEN a persistência SHALL remover somente o lote exibido. (RF-38)
10. WHEN o usuário cancela a confirmação THEN todos os arquivos da seleção SHALL permanecer intactos. (RF-05)
11. O histórico SHALL permitir gerir os conteúdos sem registrar nem exigir status de uso ou publicação. (RF-39)
12. IF o lote é interrompido após um salvamento THEN a CLI SHALL identificar itens incompletos e manter os arquivos concluídos disponíveis no histórico. (RF-40)
13. IF um caminho de exclusão resolve para fora da saída configurada THEN a persistência SHALL rejeitar a exclusão. (RNF-06, RNF-10)
14. WHEN o lote começa na data local de 1 de janeiro de 2027 THEN sua pasta SHALL identificar a semana ISO 2026-W53. (RF-32)
15. WHEN o autor edita manualmente um Markdown e o reabre no histórico THEN a CLI SHALL exibir o conteúdo atualizado do arquivo. (RF-36)
16. WHEN o autor retoma um lote parcial THEN a aplicação SHALL processar apenas as pautas pendentes no lote original, preservando inclusive edições manuais dos posts concluídos. (RF-40)

**Independent Test** — Trabalhar em pasta temporária e criar dois lotes na mesma semana, inclusive simultaneamente. Interromper um lote após dois posts e reabri-lo sem Chroma. Cancelar uma exclusão, depois confirmar seleção múltipla e exclusão de lote. Comparar os arquivos vizinhos e testar um link simbólico para fora da raiz.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-32 | 1, 14 |
| RF-33 | 2 |
| RF-34 | 3 |
| RF-35 | 4 |
| RNF-06 | 4, 13 |
| RF-36 | 5, 15 |
| RF-37 | 6, 7 |
| RF-38 | 8, 9 |
| RF-05 | 10 |
| RF-39 | 11 |
| RF-40 | 12, 16 |
| RNF-10 | 13 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
