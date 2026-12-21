# Prompt visual e geração opcional de imagem

## Problem Statement

O produto precisa entregar um prompt para cada post mesmo quando não há provedor de imagem, acesso à rede ou cota gratuita.

## Goals

Obter uma imagem opcional e manter o post disponível em qualquer resultado da chamada.

## Existing Code

`src/core/llm/types.ts` define um adaptador que cria `BaseChatModel`. A factory e os quatro SDKs declarados no manifesto atendem à geração textual. A integração visual precisa de um contrato que devolva dados da imagem e formato. O Compose existente provisiona apenas Chroma.

## Interaction and Data

Entrada: post já gerado, prompt, modo visual e provedor habilitado. No modo somente prompt, o resultado já está completo. No modo API, o sucesso entrega imagem e formato à persistência. Em falha, o texto continua revisável e o autor pode repetir a etapa visual.

## Out of Scope

Serviços pagos, ativação automática de cobrança e garantia de disponibilidade de uma cota externa.

## Assumptions & Open Questions

| Premissa | Fundamento |
| --- | --- |
| A base de implementação é a CLI TypeScript deste workspace. | Orientação do usuário e seção 2 dos requisitos. |

No MVP, cada post traz o prompt copiável. Os critérios 2 a 8 e a seleção do provedor de imagem pertencem à entrega posterior.

**Open questions:** none.

## User Stories

### MVP e entrega posterior — prompt copiável agora e geração de imagem depois

Como autor que revisa o conteúdo antes da publicação, preciso deste resultado para trabalhar com a documentação dos meus projetos.

**Acceptance Criteria**

1. WHEN o autor escolhe somente prompt THEN a CLI SHALL apresentar o prompt copiável sem invocar um provedor de imagem. (RF-28)
2. WHEN o autor escolhe gerar imagem THEN o post SHALL conservar o prompt copiável independentemente do resultado da chamada. (RF-28)
3. O componente visual SHALL permitir substituir o provedor mantendo a mesma entrada de prompt e a saída de imagem com formato. (RF-29)
4. IF o provedor visual não está habilitado pelo autor como opção gratuita THEN a aplicação SHALL impedir a chamada de geração. (RF-30, RNF-01)
5. IF a cota gratuita se esgota THEN a CLI SHALL informar o limite sem migrar para serviço pago. (RF-30)
6. IF a chamada falha por cota, rede ou resposta inválida THEN o texto, as hashtags e o prompt SHALL continuar disponíveis sem imagem incompleta associada. (RF-31)
7. WHEN uma imagem falha THEN a CLI SHALL oferecer nova tentativa para aquele post. (RF-31)
8. WHEN a geração visual tem sucesso THEN a imagem SHALL aparecer na pasta do lote associada ao post correspondente. (RF-34)

**Independent Test** — No MVP, gerar um post sem credenciais de imagem e verificar o prompt com zero chamadas visuais. Na entrega posterior, substituir o provedor por dois adaptadores de teste. Simular sucesso, cota esgotada, falha de rede e resposta inválida. Verificar texto e prompt no disco antes e depois de repetir a geração da imagem.

## Requirement Traceability

| Requisito | Critérios numerados |
| --- | --- |
| RF-28 | 1, 2 |
| RF-29 | 3 |
| RF-30 | 4, 5 |
| RNF-01 | 4 |
| RF-31 | 6, 7 |
| RF-34 | 8 |

## Success Criteria

- [ ] Demonstrar os critérios com o cenário independente e casos de falha correspondentes.
- [ ] Cobrir o fluxo de uso na ajuda e passar os testes relevantes, a checagem de tipos e o build.

## Sources

- [Requisitos da Fábrica de Posts, v1.0](../../../docs/Requisitos_Fabrica_de_Posts_LinkedIn%281%29.md). As seções 5 a 8 definem os requisitos e a seção 10 lista escolhas em aberto.
