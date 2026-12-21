# Orçamento do modelo e seleção entre direct e rag

**Verdict**: FAIL
**Proofs**: `proofs.md` at bed6575
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `test/03-contexto.test.mjs` · AC 01 desconta instruções, preferências, resposta e delimitadores | no · Afirma a aritmética com `ABC`. O teste passa se o fluxo de geração deixar de contabilizar as preferências. |
| C2 | `test/03-contexto.test.mjs` · AC 02 direct inclui todo Markdown e funciona sem Chroma até a igualdade | no · Testa `prepareContext` isoladamente com `forceRag` ausente. Cada pauta pode caber no saldo e ainda usar RAG. |
| C3 | `test/03-contexto.test.mjs` · AC 03 RAG consulta para plano e pauta e respeita o saldo | no · Chama o auxiliar duas vezes com nomes de consulta fixos. A prova passa mesmo se a geração deixar de recuperar para cada pauta. |
| C4 | `test/03-contexto.test.mjs` · AC 04 RAG exclui fontes alheias antes e depois da recuperação | yes |
| C5 | `test/03-contexto.test.mjs` · AC 05 progresso identifica direct e rag | no · Afirma a saída do callback do seletor. A prova passa se a CLI deixar de apresentar um dos modos. |
| C6 | `test/03-contexto.test.mjs` · AC 06 referências correspondem aos trechos enviados | no · Verifica o retorno do seletor para um trecho repetido. Ficam sem prova o registro por chamada e a lista de arquivos no modo direto. |
| C7 | `test/03-contexto.test.mjs` · AC 07 sem janela conhecida usa o limite conservador configurado | no · Afirma apenas a flag retornada pelo cálculo com janela omitida. A geração sempre informa a janela fixa ao auxiliar. |
| C8 | `test/03-contexto.test.mjs` · AC 08 erro de contexto informa a recusa sem expor detalhes do provedor | no · Afirma a mensagem do adaptador. A prova passa se o item afetado ficar sem identificação ou se um post salvo for alterado. |
| C9 | `test/03-contexto.test.mjs` · AC 09 indisponibilidade de Chroma resulta em erro legível | no · Verifica a exceção do seletor para erro de indexação. Ficam sem prova a recuperação, o aviso no terminal e o estado pendente do item. |
| C10 | `test/03-contexto.test.mjs` · AC 10 exige consentimento de envio antes da requisição | no · Afirma o texto da constante e a rejeição com consentimento falso. A prova passa se o terminal nunca exibir o aviso. |
| C11 | `test/03-contexto.test.mjs` · AC 11 contexto redige credenciais de documentos | no · Examina dois segredos fictícios no retorno do seletor direto. O prompt efetivamente transmitido, o modo RAG e as credenciais configuradas ficam sem prova. |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| C1 e C3 exercitam cálculo e seleção fora da chamada que os integra | `test/03-contexto.test.mjs:7,31` chama auxiliares, enquanto `src/core/post-planner.ts:58` monta o prompt e chama o modelo. | Usar o fluxo de geração com modelo e índice simulados. Verificar a reserva de resposta, a redução do saldo ao aumentar as preferências, as consultas de plano e pauta e o limite aplicado ao conteúdo recebido pelo modelo. | f25047f, f6c7fe1 |
| C2 força RAG em pautas individuais cujo conteúdo cabe em direct | `src/core/post-batch.ts:64,85` propaga a seleção do plano. Num lote local de dois repositórios, o plano custou 2138 para um saldo de 1562. Cada pauta custou 1069 para um saldo de 1097, mas ambas ficaram em RAG. | Fazer a seleção em cada chamada a partir dos documentos no escopo e do saldo. Verificar no modelo simulado que o plano recebe trechos e cada pauta recebe seu documento integral. | f25047f |
| C5 tem prova no seletor e deixa a apresentação da CLI em aberto | `test/03-contexto.test.mjs:56` verifica mensagens injetadas diretamente no auxiliar. | Exercitar a criação no terminal com chamadas de ambos os modos e conferir a mensagem exibida para cada uma. | f6c7fe1 |
| C6 perde o registro das fontes efetivamente enviadas | `src/core/post-planner.ts:100` devolve temas e estratégia, descartando as referências do plano. `src/core/post-draft.ts:37` guarda apenas as fontes apontadas pelo modelo. | Registrar as referências de cada chamada planejada ou de rascunho, com revisão e trecho quando aplicável. Comparar esse registro com as linhas de contexto capturadas no modelo simulado em `direct` e `rag`. | f25047f |
| C7 não verifica o aviso nem permite exercitar capacidade desconhecida pela geração | `test/03-contexto.test.mjs:13` omite a janela apenas no teste unitário. `src/core/post-planner.ts:64` sempre envia `MODEL_WINDOW`. | Representar a capacidade estimada no perfil usado para a chamada. Simular um perfil sem janela e verificar em terminal o aviso e no contexto o uso do teto configurado. | f25047f |
| C8 e C9 deixam o estado do lote após falha sem prova | `test/03-contexto.test.mjs:70,82` termina na rejeição dos auxiliares. | Salvar um primeiro post em diretório temporário e falhar no segundo item, separadamente com recusa de contexto da Groq e indisponibilidade na recuperação RAG. Conferir o identificador e o motivo no terminal, o item pendente e o primeiro arquivo intacto. | |
| C10 não prova a ordem entre aviso e envio | `test/03-contexto.test.mjs:89` lê `groqNotice` diretamente e exercita só a recusa no adaptador. | Registrar eventos de terminal e do provedor simulado. Exigir aviso antes da pergunta e da requisição. Confirmar zero requisições quando o operador recusa. | a7d4123 |
| C11 deixa o envio real e formatos estruturados de segredos sem prova | `test/03-contexto.test.mjs:75` não intercepta a fronteira de envio. A redação em `src/core/post-context.ts:18` procura um nome seguido do separador e deixa de tratar campos com nomes delimitados em configuração estruturada. | Cobrir credenciais de configuração comuns e valores conhecidos no prompt capturado na fronteira simulada da Groq em `direct` e `rag`, com valores fictícios. Preservar a validade dos registros JSON da documentação após a redação. | |
