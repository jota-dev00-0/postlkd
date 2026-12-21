# Geração de texto no Postlkd

**Status** — Proposta para revisão.

## Architecture Overview

Recomendo planejar o lote uma vez e gerar um post por vez. Com cinco pautas sustentadas, o caminho de sucesso usa seis chamadas textuais. Depois de cada rascunho válido, o sistema salva o Markdown. Se o quarto post falhar, a retomada usa o plano salvo e começa pelas pendências. Para um único post, a geração escolhe a pauta e redige o texto na mesma chamada.

Uma alternativa seria gerar o lote inteiro numa chamada. Ela economizaria repetições de contexto, mas exigiria uma resposta maior e dificultaria recuperar posts individuais de uma resposta interrompida.

## Providers

| Uso | Seleção proposta | Condição de uso |
| --- | --- | --- |
| Padrão | Groq Free com `openai/gpt-oss-20b` | O autor habilita uma conta no plano gratuito e aceita o envio de documentos. Revalidar disponibilidade do modelo e cotas antes da entrega. [Limites da Groq](https://console.groq.com/docs/rate-limits) |

O adaptador Groq do fork fornece o ponto de integração. A geração verifica a seleção e a habilitação do plano gratuito antes de chamar a factory. Se o plano gratuito não puder ser estabelecido, a geração pausa e informa como revisar a configuração. Se uma cota acabar, o sistema salva o progresso e informa quando o autor pode tentar de novo.

## Token Budget

- Começar com teto configurável de 4.096 tokens totais por chamada. Usar o menor valor entre esse teto, a janela efetiva do modelo e o limite aplicável do provedor. É um parâmetro da aplicação. A capacidade efetiva do `openai/gpt-oss-20b` deve ser validada contra a janela e as cotas vigentes da Groq.
- Reservar inicialmente 512 tokens para o plano de cinco pautas e 768 para a resposta de um post. Contabilizar instruções, preferências e referências antes de calcular o saldo. Para uma quantidade ou tamanho maior, recalcular a reserva. Se a resposta não couber, oferecer ajuste antes de consumir a cota.
- Estimar os tokens localmente. Se a documentação elegível couber, enviar o conteúdo completo em `direct`. Se ultrapassar o saldo, usar `rag` com embeddings locais, iniciando com até quatro trechos pertinentes por consulta e respeitando o saldo de tokens. Deduplicar trechos no contexto.
- Gerar corpo, hashtags e prompt visual juntos. Associar as referências a partir das fontes entregues. Não usar uma chamada extra para formatar o Markdown ou criar o prompt de imagem.

## Data and Recovery

O plano salvo associa cada pauta a um identificador estável no lote e às fontes selecionadas. O processamento usa esse identificador para persistir o post e marcar a pauta concluída. A retomada reconcilia o plano com os arquivos antes de chamar o modelo. Uma interrupção entre gravar o Markdown e atualizar o progresso deve preservar o arquivo existente. Conteúdo editado pelo usuário permanece no disco. A remoção confirmada de um post concluído também precisa ser distinguida de uma pauta pendente para evitar sua recriação.

## Risks & Concerns

| Evidência no fork | Tratamento proposto |
| --- | --- |
| A factory aceita um modelo arbitrário e o adaptador Groq traz uma lista estática. | Restringir o fluxo de posts aos perfis habilitados. Validar o catálogo gratuito antes de liberar um perfil remoto. |
| O retriever global em chat.ts não restringe as fontes. | Recuperar dentro do escopo do lote e da pauta antes de montar o contexto. |
| A cadeia atual devolve texto livre. | Conferir os campos obrigatórios e fontes conhecidas antes de persistir um rascunho. Resposta incompleta deixa a pauta pendente. |
| Uma repetição automática pode consumir a cota duas vezes. | Usar chamadas sequenciais e nova tentativa explícita por item pendente, respeitando o tempo de espera informado pelo provedor. |

## Verification

Com provedores simulados, contar uma chamada para um post e seis para cinco posts no caminho de sucesso. Verificar zero chamadas à API de imagens. Simular cota esgotada, interrupção de escrita e retomada em outra semana. Comparar os arquivos concluídos byte a byte, inclusive um Markdown editado manualmente. Validar seleção direct/rag dos dois lados do saldo e no ponto de igualdade.
