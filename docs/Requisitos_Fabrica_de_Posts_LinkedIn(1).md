# Fábrica de Posts para LinkedIn — Documento de Requisitos

**Versão:** 1.0  
**Data:** 21/12/2026  
**Estado:** base para especificações e planejamento  
**Nome do produto:** provisório; a definir

## 1. Objetivo e contexto

Criar uma aplicação de linha de comando (CLI) interativa que transforma a documentação Markdown de um ou mais repositórios GitHub em rascunhos de posts para LinkedIn. O objetivo principal é produzir conteúdo suficiente para **cinco posts por semana**, com possibilidade de configurar outra quantidade.

Cada post deve reunir texto, hashtags, prompt para geração de imagem e indicação das fontes. A geração automática de imagens por API gratuita é opcional. A aplicação deve funcionar com orçamento financeiro zero, sujeita às cotas e à disponibilidade dos serviços gratuitos.

O público inicial é o próprio usuário, interessado em apresentar projetos e produzir conteúdo educativo sobre tecnologia, com revisão humana antes de publicar.

## 2. Relação com o DocGoDoc

O desenvolvimento partirá de um **fork do [DocGoDoc](https://github.com/jota-dev00-0/DocGoDoc)**. O repositório original fornece uma CLI TypeScript com ingestão de README do GitHub, divisão de texto, embeddings locais, Chroma, recuperação de contexto e seleção de provedores de LLM. A licença indicada no repositório é MIT; preservar os avisos e condições aplicáveis ao criar e distribuir o fork.

| Componente existente | Direção para o novo projeto |
| --- | --- |
| CLI com Commander | Evoluir para menus interativos e manter ajuda e comandos diretos. |
| Cliente GitHub e leitura de README | Ampliar para descoberta recursiva de arquivos `.md`. |
| Chunking, embeddings e Chroma | Reaproveitar quando o modo RAG for escolhido. |
| Seleção de provedores de LLM | Manter a modularidade e configurar provedores gratuitos. |
| Recuperação e resposta a perguntas | Adaptar para pautas, geração de posts e indicação de fontes. |
| Prompt de perguntas e respostas | Substituir ou ampliar com instruções para planejamento e geração de conteúdo. |

**Pontos para verificar e adaptar:** no código examinado, os documentos são adicionados ao índice com metadados de origem, mas a recuperação observada não filtra por repositório. O fork deve garantir isolamento por fonte e definir reindexação sem duplicatas. A análise inicial cobriu README e partes centrais do código; uma inspeção completa do fork deve preceder decisões de implementação.

## 3. Escopo do produto

### Incluído

- CLI interativa com ajuda, menus, configurações, histórico e gerenciamento de conteúdos.
- Um ou vários repositórios GitHub por lote.
- Descoberta automática e recursiva de arquivos `.md` dos repositórios.
- Seleção automática entre envio direto da documentação e RAG.
- Planejamento e geração de um post ou de um lote, com cinco posts como padrão semanal.
- Post de apresentação de projeto, educativo ou combinação dos dois.
- Geração de hashtags e de prompt visual para cada post.
- Geração automática opcional de imagens por API dentro de cota gratuita; prompt copiável sempre disponível.
- Salvamento local por post e exclusão de posts ou lotes completos.

### Fora do escopo inicial

- API própria, aplicação web ou aplicativo mobile.
- Publicação ou agendamento automático no LinkedIn.
- Rastreamento de publicação, métricas ou status de conteúdo usado.
- Integrações pagas ou cobrança automática após esgotar cotas gratuitas.
- Análise obrigatória de código-fonte, documentos que não sejam `.md` ou sites externos.

## 4. Fluxo principal

1. Usuário abre a CLI e escolhe gerar um post ou lote.
2. Informa um ou mais repositórios e define ou aceita preferências salvas.
3. A aplicação descobre os arquivos `.md` elegíveis, registra sua origem e avalia seu conteúdo.
4. Compara o tamanho estimado da documentação com o orçamento de contexto disponível para o modelo.
5. Usa a documentação completa quando couber no orçamento; caso contrário, indexa e recupera trechos relevantes.
6. Propõe pautas distintas e cria o conteúdo individual de cada post.
7. Gera hashtags e prompt visual; se solicitado e disponível, gera uma imagem por API gratuita.
8. Salva automaticamente os resultados e apresenta o lote para revisão e gerenciamento.

Se as fontes forem insuficientes para sustentar a quantidade solicitada, avisar e oferecer menos pautas ou solicitar informações adicionais, sem inventar fatos para preencher o lote.

## 5. Requisitos funcionais

### 5.1 CLI e preferências

- **RF-01 — Menu interativo:** ao iniciar sem argumentos, apresentar menu navegável para criar conteúdo, consultar lotes, gerenciar conteúdos, alterar configurações e acessar ajuda.
- **RF-02 — Ajuda:** disponibilizar `--help` com descrição de comandos, opções, exemplos e instruções de configuração. Os nomes definitivos dos comandos serão especificados depois.
- **RF-03 — Assistente de criação:** orientar o usuário por escolhas de fontes, quantidade, tipo de post, público, tom, idioma, foco e modo de imagem, oferecendo padrões reutilizáveis.
- **RF-04 — Preferências:** permitir salvar e editar configurações como idioma, tom, público, provedor e opção de imagem. Não expor chaves em saídas ou logs.
- **RF-05 — Cancelamento:** permitir cancelar a interação sem comprometer conteúdos já salvos.
- **RF-06 — Progresso:** mostrar, de forma legível, as etapas relevantes e a estratégia de contexto selecionada.

### 5.2 Fontes e preparação

- **RF-07 — Repositórios:** aceitar um ou mais repositórios GitHub identificados por URL ou identificação equivalente.
- **RF-08 — Descoberta:** varrer recursivamente os repositórios selecionados e identificar arquivos `.md`, incluindo README quando presente, sem seleção manual obrigatória.
- **RF-09 — Limites de varredura:** aplicar limites configuráveis de número e tamanho de arquivos e ignorar diretórios irrelevantes definidos na especificação técnica; informar quando arquivos forem ignorados ou o conjunto for truncado.
- **RF-10 — Proveniência:** associar cada documento ao repositório, caminho e, quando disponível, referência ou revisão obtida, para permitir rastreabilidade.
- **RF-11 — Índice isolado:** em modo RAG, consultar apenas os repositórios e documentos pertinentes à solicitação e preservar a origem dos trechos.
- **RF-12 — Atualização do índice:** evitar duplicatas e dados obsoletos ao reprocessar documentos alterados. O mecanismo específico será definido em especificação técnica.

### 5.3 Seleção de contexto

- **RF-13 — Avaliação de contexto:** estimar os tokens da documentação e comparar o resultado com o orçamento de contexto do modelo configurado, reservando espaço para instruções, preferências e resposta.
- **RF-14 — Modo direto:** se todo o conteúdo elegível couber no orçamento, fornecer os documentos completos ao modelo sem exigir indexação vetorial para essa geração.
- **RF-15 — Modo RAG:** se o conteúdo ultrapassar o orçamento, dividir e indexar os documentos e recuperar trechos relevantes para o planejamento e para cada pauta.
- **RF-16 — Estratégia observável:** informar se foi usado `direct` ou `rag` e manter registro das fontes efetivamente fornecidas ao modelo.
- **RF-17 — Limites do modelo:** validar ou estimar o orçamento usando o modelo configurado; se não houver estimativa confiável, usar um limite conservador configurável e informar a limitação. Tratar erros de contexto excedido sem perda de resultados já salvos.

### 5.4 Planejamento e conteúdo

- **RF-18 — Quantidade:** gerar um post ou um lote configurável, com cinco posts como padrão para uma semana.
- **RF-19 — Tipos:** oferecer apresentação de projeto, conteúdo educativo ou mistura de ambos.
- **RF-20 — Pautas distintas:** planejar pautas relacionadas às fontes, procurando variar tema e abordagem entre os posts do lote.
- **RF-21 — Uso de vários repositórios:** permitir distribuição automática ou orientação do usuário sobre a quantidade por repositório. Só relacionar projetos quando houver base para isso.
- **RF-22 — Texto:** criar rascunho adaptado ao foco, público, tom, idioma e tamanho escolhidos.
- **RF-23 — Hashtags:** sugerir hashtags pertinentes ao tema e público; usar até cinco por padrão, configurável. Não prometer impressões ou alcance.
- **RF-24 — Prompt visual:** criar, para cada post, um prompt copiável para ferramentas externas de geração de imagem, coerente com o conteúdo.
- **RF-25 — Fidelidade:** não apresentar funcionalidades, métricas, resultados ou experiências pessoais não fornecidos como fatos. Distinguir o que é comprovado pela documentação de explicações gerais geradas pelo modelo.
- **RF-26 — Fontes por post:** listar arquivos e repositórios usados em cada post; no modo RAG, incluir referências aos trechos recuperados quando viável.
- **RF-27 — Insuficiência de contexto:** comunicar quando as fontes não sustentarem uma pauta ou a quantidade solicitada; permitir solicitar dados adicionais ou gerar menos posts.

### 5.5 Imagens e custo

- **RF-28 — Modos de imagem:** oferecer geração apenas de prompt e geração opcional de imagem por API gratuita. O prompt deve estar disponível nos dois modos.
- **RF-29 — Provedor substituível:** encapsular a integração de imagem para permitir trocar de serviço. Cloudflare Workers AI com FLUX é uma candidata a validar, não uma garantia de disponibilidade ou qualidade.
- **RF-30 — Custo zero:** usar apenas opções gratuitas habilitadas pelo usuário; não ativar plano pago nem recorrer automaticamente a serviço pago. Informar limites atingidos e manter o resultado textual.
- **RF-31 — Falha de imagem:** preservar post, hashtags e prompt caso a geração de imagem falhe ou a cota se esgote; informar o erro e permitir nova tentativa.

### 5.6 Saída e gestão

- **RF-32 — Salvamento:** salvar automaticamente cada post em seu próprio arquivo Markdown, organizado por lote semanal.
- **RF-33 — Conteúdo do arquivo:** incluir texto, hashtags, prompt de imagem e fontes. Metadados adicionais podem ser definidos na especificação de formato.
- **RF-34 — Imagem associada:** quando gerada, salvar a imagem na pasta do lote com nome que corresponda ao post e extensão adequada ao formato real.
- **RF-35 — Proteção contra sobrescrita:** criar identificador distinto para lotes da mesma semana e não sobrescrever conteúdo anterior automaticamente.
- **RF-36 — Histórico:** permitir listar lotes salvos, examinar um lote e visualizar cada post pela CLI.
- **RF-37 — Exclusão individual:** permitir selecionar um ou mais posts e remover os arquivos de texto e imagens associados, após exibir os itens e obter confirmação.
- **RF-38 — Exclusão de lote:** permitir selecionar e remover um lote completo, após exibir o alvo e obter confirmação.
- **RF-39 — Sem status de uso:** não registrar nem exigir status de usado ou publicado; a exclusão é manual.
- **RF-40 — Falha parcial:** preservar resultados já gerados e salvos quando houver falha no processamento do lote e identificar o que não foi concluído.

## 6. Organização dos arquivos

Exemplo ilustrativo; os números e a extensão da imagem são exemplos:

```text
output/
├── post-2026-W52/
│   └── content/
│       ├── post-01.md
│       ├── post-01.png
│       ├── post-02.md
│       ├── post-02.png
│       ├── post-03.md
│       ├── post-04.md
│       └── post-05.md
└── post-2026-W52-02/
    └── content/
        └── post-01.md
```

A pasta `content/` reúne os textos e as imagens. Arquivos de imagem só existem se a geração automática tiver sucesso. O formato de data, o fuso usado para a semana e o identificador exato do lote serão definidos na especificação de persistência.

## 7. Requisitos não funcionais

- **RNF-01 — Orçamento:** execução planejada para custo financeiro zero dentro de cotas gratuitas; limites, indisponibilidade e mudanças de preço não são controlados pela aplicação.
- **RNF-02 — Apresentação:** interface agradável com cores, espaçamento, caixas e indicadores de progresso, sem prejudicar a legibilidade.
- **RNF-03 — Compatibilidade de terminal:** manter a CLI utilizável em terminais estreitos e sem cor; oferecer saída compreensível em caso de limitações de suporte.
- **RNF-04 — Modularidade:** separar interface, ingestão, decisão de contexto, recuperação, geração, provedores e persistência.
- **RNF-05 — Observabilidade:** apresentar etapas e erros claros; evitar imprimir tokens, chaves e conteúdo sensível em logs.
- **RNF-06 — Integridade:** evitar perda silenciosa de arquivos, sobrescrita não autorizada e exclusões fora do diretório de saída configurado.
- **RNF-07 — Privacidade:** informar que documentos enviados a provedores externos deixam a máquina; não transmitir credenciais do GitHub ou outros segredos nos prompts.
- **RNF-08 — Resiliência:** tratar repositório inacessível, ausência de Markdown, erros de rede, cotas esgotadas, respostas inválidas e falhas parciais.
- **RNF-09 — Rastreabilidade:** manter vínculo entre conteúdo gerado e fontes, inclusive em lotes com vários repositórios.
- **RNF-10 — Testabilidade:** manter regras de seleção de contexto, isolamento de fontes, geração de caminhos e exclusão verificáveis por testes automatizados.

## 8. Critérios de aceitação principais

1. **CLI:** dado que o usuário executa a aplicação sem argumentos em um terminal interativo, quando o programa inicia, então apresenta um menu navegável; `--help` apresenta instruções e exemplos.
2. **Fontes:** dado um ou mais repositórios acessíveis com arquivos `.md`, quando a descoberta termina, então o sistema identifica os arquivos elegíveis e apresenta falhas ou limites encontrados.
3. **Contexto direto:** dado que os documentos cabem no orçamento configurado, quando o conteúdo é processado, então os documentos são fornecidos diretamente ao modelo e a estratégia é identificada como `direct`.
4. **RAG:** dado que os documentos ultrapassam o orçamento, quando uma pauta é processada, então são recuperados trechos relevantes apenas das fontes pertinentes e a estratégia é identificada como `rag`.
5. **Lote:** dada documentação suficiente e quantidade padrão, quando a geração é concluída, então são disponibilizados cinco posts com temas distintos, cada um com texto, hashtags, prompt e fontes.
6. **Fontes insuficientes:** dada documentação insuficiente, quando o sistema não consegue sustentar cinco pautas, então avisa e permite gerar menos ou receber informações adicionais.
7. **Imagem opcional:** dado que a geração automática está desativada, quando o post é salvo, então o prompt está presente sem exigir arquivo de imagem; se ativada e bem-sucedida, a imagem fica associada ao post.
8. **Falha parcial:** dada uma falha na geração de imagem ou de um post, quando o processamento é interrompido ou finalizado, então os resultados bem-sucedidos são preservados e o usuário é informado dos itens pendentes.
9. **Salvamento:** dado um lote concluído ou parcialmente concluído, quando os posts disponíveis são persistidos, então cada post tem seu próprio `.md` em `output/post-{week}/content/`, sem sobrescrever lote anterior.
10. **Exclusão individual:** dado um post com texto e imagem, quando o usuário seleciona a exclusão e confirma, então ambos os arquivos associados são removidos e os outros posts permanecem.
11. **Exclusão de lote:** dado um lote salvo, quando o usuário seleciona o lote e confirma a exclusão, então somente os arquivos daquele lote são removidos.
12. **Sem custos automáticos:** dado o esgotamento de uma cota gratuita, quando uma chamada falha, então a aplicação informa o problema sem migrar automaticamente para um serviço pago.

## 9. Orientações para spec-driven development

Este documento define **o quê e por quê**. Ele é a fonte de requisitos para as especificações; não substitui decisões técnicas, contratos de interface ou tarefas de implementação.

Para cada funcionalidade, produzir antes da implementação uma especificação que contenha:

1. Objetivo, escopo e requisitos relacionados pelos IDs acima.
2. Fluxos de interação, entradas, saídas e regras de validação.
3. Critérios de aceitação verificáveis, incluindo falhas, limites e cancelamento.
4. Contratos e estrutura de dados quando necessários.
5. Dependências, premissas, decisões pendentes e restrições de custo.
6. Estratégia de testes e definição de pronto.
7. Plano de implementação em tarefas pequenas, rastreáveis à especificação.

### Especificações sugeridas

| Ordem | Especificação | Requisitos principais |
| --- | --- | --- |
| 1 | Base do fork, CLI e configuração | RF-01 a RF-06; RNF-01 a RNF-05 |
| 2 | Descoberta de Markdown e proveniência | RF-07 a RF-12 |
| 3 | Orçamento de contexto, modo direto e RAG | RF-13 a RF-17 |
| 4 | Planejamento e geração de posts | RF-18 a RF-27 |
| 5 | Persistência, visualização e exclusão | RF-32 a RF-40 |
| 6 | Integração opcional de imagens | RF-28 a RF-31 |

A ordem pode ser ajustada conforme dependências. Uma entrega inicial útil pode combinar as cinco primeiras especificações em versões reduzidas e manter a geração de imagens por API como etapa posterior, preservando o prompt visual desde o início.

### Definição geral de pronto

Uma funcionalidade está pronta quando sua especificação e critérios foram atendidos; os testes relevantes passaram; erros e limites foram tratados; o fluxo foi documentado na ajuda; e não foram introduzidos custos automáticos ou perda silenciosa de dados.

## 10. Decisões pendentes

- Nome público e comando final da CLI.
- Bibliotecas de interface interativa e detalhes visuais.
- Modelo e provedor gratuitos de texto efetivamente disponíveis no momento da implementação.
- Provedor de imagem inicial, qualidade aceitável, formatos, cotas e condições de uso.
- Repositórios privados: necessidade, autenticação e permissões mínimas.
- Limites de varredura, diretórios ignorados, limite de tokens, modelo de embeddings e critérios de reindexação.
- Formato exato dos arquivos Markdown, metadados, datas, fuso e identificadores de lote.
- Edição de post pela própria CLI versus edição manual dos arquivos salvos.
- Estratégia para retomar ou tentar novamente itens que falharam em um lote.

Essas decisões devem ser resolvidas nas especificações correspondentes. Nenhuma delas autoriza gastos ou publicação automática.
