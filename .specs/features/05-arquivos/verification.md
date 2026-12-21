# 05-arquivos verification

**Verdict**: FAIL  
**Proofs**: `proofs.md` at bed6575  
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `test/05-arquivos.test.mjs` `05-arquivos AC 01 cada rascunho gravado tem arquivo próprio e não sobrescreve` | no — prova a gravação direta, sem observar o arquivo durante a geração do lote |
| C2 | `test/05-arquivos.test.mjs` `05-arquivos AC 02 Markdown contém texto, hashtags, prompt e fontes` | yes — compara o conteúdo completo no caminho exigido |
| C4 | `test/05-arquivos.test.mjs` `05-arquivos AC 04 lotes simultâneos reservam pastas distintas` | yes — verifica IDs simultâneos, diretórios e preservação do arquivo após outra reserva |
| C5 | `test/05-arquivos.test.mjs` `05-arquivos AC 05 histórico lista lotes, abre lote e exibe o Markdown` | no — cobre o primeiro lote com um único post |
| C6 | `test/05-arquivos.test.mjs` `05-arquivos AC 06 prévia da seleção contém Markdown e imagem associados` | no — observa os nomes enviados à confirmação da persistência, sem verificar o diálogo do usuário |
| C7 | `test/05-arquivos.test.mjs` `05-arquivos AC 07 exclusão confirmada remove a seleção e mantém vizinhos` | no — verifica o estado final de arquivos para dois IDs salvos, sem validar a prévia confirmada ou as pautas ainda pendentes |
| C8 | `test/05-arquivos.test.mjs` `05-arquivos AC 08 exclusão mostra o lote original na confirmação` | no — testa o callback da persistência, sem observar o lote exibido ou o pedido de confirmação na CLI |
| C9 | `test/05-arquivos.test.mjs` `05-arquivos AC 09 exclusão remove apenas o lote confirmado` | yes — confirma via callback e verifica o lote vizinho e seu Markdown |
| C10 | `test/05-arquivos.test.mjs` `05-arquivos AC 10 cancelar exclusão conserva arquivos` | no — verifica apenas um Markdown, sem imagem associada nem cancelamento pelo terminal |
| C11 | `test/05-arquivos.test.mjs` `05-arquivos AC 11 remoção grava estado interno removed sem status editorial` | no — confere o manifesto após uma exclusão da persistência, sem passar pela gestão da CLI |
| C12 | `test/05-arquivos.test.mjs` `05-arquivos AC 12 plano incompleto distingue itens gravados de pendentes após interrupção` | no — confere a recuperação do manifesto e a leitura direta, sem consultar o histórico |
| C13 | `test/05-arquivos.test.mjs` `05-arquivos AC 13 caminho fora da raiz por link simbólico é rejeitado` | no — verifica a rejeição em `batchPath` e deixa as interfaces de exclusão sem prova |
| C14 | `test/05-arquivos.test.mjs` `05-arquivos AC 14 primeiro dia de 2027 pertence à semana ISO 2026-W53` | yes — confere o identificador da reserva em 1º de janeiro à hora local |
| C15 | `test/05-arquivos.test.mjs` `05-arquivos AC 15 reabrir lê a edição atual do Markdown` | no — chama `readPost` diretamente, sem reabrir o arquivo pelo histórico |
| C16 | `test/05-arquivos.test.mjs` `05-arquivos AC 16 gestão retoma só os itens pendentes no lote original` | no — prova uma falha recuperável e deixa o encerramento abrupto fora da cobertura |

O AC 3 está sem check no MVP. A seção Interaction and Data do spec atribui a escrita de imagens à etapa de API visual, e `.specs/.STATE.md` AD-002 e `06-imagens/spec.md` registram esse escopo posterior.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| C1 — o teste permite adiar o salvamento até o fim do lote | `test/05-arquivos.test.mjs:48–56` chama `writePost` diretamente. A decisão sobre quando escrever ocorre em `src/core/post-batch.ts:83–89`. | Gerar dois itens e, na segunda chamada do modelo simulado, conferir que o primeiro Markdown já existe em `content/` com seu texto e nome próprios. | bc876ca |
| C5 e C15 — as provas permitem que o histórico abra somente um post ou mostre texto desatualizado | `test/05-arquivos.test.mjs:161–170` cria só um lote e um post. A edição em `test/05-arquivos.test.mjs:66–73` é lida com `readPost`, enquanto a saída do histórico acontece em `src/cli/history.ts:22–35`. | Criar dois lotes com múltiplos posts e reabrir um post editado pela CLI. Conferir os dois lotes, o destino escolhido e o texto atualizado. | f6c7fe1 |
| C6 e C8 — as provas omitem a interface de confirmação e a prévia de posts mostra só nomes | `test/05-arquivos.test.mjs:90–100,113–121` chama funções de armazenamento. `src/cli/history.ts:41–53` imprime os nomes e pede confirmação. Uma seleção local com um Markdown mostrou `post-01.md` sem o texto desse arquivo. | Exibir o texto e a referência identificável da imagem associada antes de confirmar a seleção. Testar a ordem da prévia e da confirmação real do terminal nos fluxos de posts e lote. | 1724775 |
| C7 — a exclusão marca como removida uma pauta pendente omitida na prévia | No probe pelo menu de gestão, selecionar `post-01 post-02` com apenas `post-01` salvo exibiu `post-01.md`. Após `SIM`, as duas pautas tinham `status: removed`. `src/storage/delete-content.ts:13–29` monta a prévia a partir dos arquivos e altera o manifesto a partir dos IDs brutos. `test/05-arquivos.test.mjs:102–111` usa somente IDs com arquivos. | Validar cada ID selecionado antes da confirmação ou restringir as mudanças no manifesto aos IDs efetivamente exibidos. Preservar a pauta pendente nesse cenário e verificar o resultado. | 1724775 |
| C10 e C11 — a prova preserva um Markdown e inspeciona o manifesto, deixando de exercitar o diálogo de gestão | `test/05-arquivos.test.mjs:132–150` chama a persistência diretamente. A decisão do usuário chega pelo prompt em `src/cli/history.ts:40–53`. | Cancelar exclusão de posts e lote pelo terminal com Markdown e imagem associados, conferindo todos os arquivos. Completar uma ação de gestão com um lote sem campos editoriais e verificar a saída do fluxo. | 1724775 |
| C12 — a prova registra estados sem conferir o acesso pelo histórico | `test/05-arquivos.test.mjs:75–88` lê o manifesto e o Markdown diretamente após uma exceção. O histórico decide como anunciar pendências e abrir o Markdown em `src/cli/history.ts:23–35`. | Abrir o lote interrompido pelo histórico e conferir a identificação da pendência e o conteúdo do post concluído. | f6c7fe1 |
| C13 — a proteção fica provada no auxiliar de caminhos | `test/05-arquivos.test.mjs:31–37` chama só `batchPath`. Os pontos de exclusão estão em `src/storage/delete-content.ts:8–11,36–42`. | Cobrir a recusa nas duas interfaces públicas de exclusão, usando diretórios descartáveis e conferindo a integridade dos arquivos sentinela. | f6c7fe1 |
| C16 — uma interrupção abrupta bloqueia a retomada pela CLI | Um subprocesso local terminou abruptamente com código 17 após obter a trava de um lote parcial. O histórico listou `Pendentes: post-02`, mas retomar devolveu `Este lote está em processamento` e chamou o modelo zero vezes. `src/storage/batch-manifest.ts:45–58` trata a trava deixada pelo processo como ativa. `test/05-arquivos.test.mjs:181–201` cobre retorno normal após erro do modelo. | Permitir recuperar a trava de um processo encerrado com segurança, mantendo a exclusão mútua de processos ativos. Testar a retomada pelo histórico após encerramento abrupto. | 1724775 |
