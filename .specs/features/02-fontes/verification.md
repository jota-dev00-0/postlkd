# Descoberta, proveniência e atualização das fontes

**Verdict**: FAIL
**Proofs**: `proofs.md` at bed6575
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `test/02-fontes.test.mjs` · AC 01 interpreta URL e owner/repo e verifica a branch | no · O teste normaliza duas formas do mesmo nome e resolve um único repositório. |
| C2 | `test/02-fontes.test.mjs` · AC 02 descobre README e Markdown em diretórios sem seleção manual | yes |
| C3 | `test/02-fontes.test.mjs` · AC 03 exclui arquivos acima do limite e em diretórios ignorados | no · Os dois descartes ocorrem antes de atingir o limite configurado de arquivos. |
| C4 | `test/02-fontes.test.mjs` · AC 04 limita a quantidade e informa truncamento | yes |
| C5 | `test/02-fontes.test.mjs` · AC 05 fornece conteúdo com caminho, repositório e revisão | yes |
| C6 | `test/02-fontes.test.mjs` · AC 06 filtro limita a busca antes de aplicar k | yes |
| C7 | `test/02-fontes.test.mjs` · AC 07 reindexação mantém as mesmas chaves consultáveis | yes |
| C8 | `test/02-fontes.test.mjs` · AC 08 consulta à nova revisão não inclui conteúdo alterado ou removido | yes |
| C9 | `test/02-fontes.test.mjs` · AC 09 erros dizem fonte e categoria sem vazar cabeçalhos | no · Afirma os motivos no auxiliar de metadados. A saída da CLI e as falhas durante a leitura ficam sem prova. |
| C10 | `test/02-fontes.test.mjs` · AC 10 ausência de Markdown elegível impede a geração | no · Afirma o callback e a rejeição da descoberta. O teste passa mesmo se a CLI omitir a ausência ou iniciar a geração indevidamente. |
| C11 | `test/02-fontes.test.mjs` · AC 11 fontes privadas ou sem visibilidade verificável são recusadas | no · Chama apenas a verificação de visibilidade. A descoberta pode voltar a ler a árvore sem causar falha na prova. |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| C1 deixa a seleção com mais de uma fonte sem prova | Em `test/02-fontes.test.mjs:9`, as duas referências resultam em `org/project`. | Descobrir documentos de dois repositórios distintos na mesma entrada, um por URL e outro por identificador, com caminhos iguais e Markdown diferente. Comparar os dois repositórios e textos. | 6c35e7b |
| C3 perde avisos de exclusão após o limite de quantidade | `src/github/documents.ts:100` interrompe a varredura. A simulação local com `maxFiles=1`, `maxBytes=16`, README, outro elegível, `docs/oversized.md` e `vendor/ignored.md` fez apenas uma leitura de blob e retornou só o aviso de truncamento. | Continuar avaliando os metadados restantes para relatar exclusões por tamanho e diretório, mantendo o limite de leituras e emitindo o aviso de truncamento uma vez. Provar o caso no C3. | 6c35e7b |
| C9 e C10 deixam sem prova o resultado visível no fluxo de criação | `test/02-fontes.test.mjs:20,76` verifica metadados ou descoberta isoladamente. | Exercitar o terminal com descoberta real e GitHub simulado. Incluir indisponibilidade, cota e rede durante uma descoberta parcial, além de um conjunto sem Markdown. Verificar fonte e motivo no terminal e ausência de chamada ao modelo no caso vazio. | bc876ca |
| C11 deixa sem prova a exclusão do repositório na descoberta do lote | `test/02-fontes.test.mjs:123` termina na mesma função que consulta metadados. | Simular uma fonte pública e uma privada ou sem visibilidade na descoberta real. Conferir o aviso com a identidade da fonte, os caminhos solicitados e os documentos retornados ao lote. | 6c35e7b |
