# Postlkd

CLI para criar rascunhos Markdown de LinkedIn a partir de repositórios GitHub públicos. Cada post inclui texto, hashtags, prompt de imagem e fontes.

## Instalação local

Requisitos de desenvolvimento: Node.js 22+ e npm. Para RAG, instale Docker ou disponibilize um servidor Chroma.

```bash
npm ci
npm run build
npm link
postlkd --help
postlkd --version
```

`npm link` cria o comando global apontando para o projeto. Após alterações em TypeScript, execute `npm run build` novamente. Para remover o vínculo, use `npm unlink -g postlkd`.

### Instalar por arquivo

```bash
npm pack --dry-run
npm pack
npm install -g ./postlkd-1.0.0.tgz
postlkd --help
```

O pacote contém o JavaScript compilado, README e licença. A instalação do pacote requer acesso às dependências npm. Use um prefixo npm do usuário ou gerenciador de versões do Node. Evite `sudo npm install -g`.

## Configuração

As preferências ficam em `$XDG_CONFIG_HOME/postlkd/preferences.json` ou `~/.config/postlkd/preferences.json`. Para uso global, crie `~/.config/postlkd/.env` (ou use `XDG_CONFIG_HOME`) e configure `GROQ_API_KEY`. `GITHUB_TOKEN` é opcional e aumenta a cota da API GitHub.

```bash
mkdir -p "${XDG_CONFIG_HOME:-$HOME/.config}/postlkd"
cp .env.example "${XDG_CONFIG_HOME:-$HOME/.config}/postlkd/.env"
chmod 600 "${XDG_CONFIG_HOME:-$HOME/.config}/postlkd/.env"
```

Edite o arquivo e substitua os valores de exemplo. Variáveis do processo têm prioridade sobre o `.env` do diretório atual, seguido pelo arquivo do usuário. Para desenvolvimento, também é possível copiar `.env.example` para `.env` na raiz do projeto. Não versione chaves.

Os lotes ficam em `posts-LinkedIn` dentro da pasta Documentos do sistema.

- Windows consulta a pasta Documentos do sistema, incluindo redirecionamentos como OneDrive.
- macOS consulta a pasta Documentos do usuário.
- Linux usa a pasta Documentos configurada pelo XDG, com fallback para `~/Documents`.

Execute `postlkd pasta` para ver o destino efetivo. Para usar outro destino, defina `POSTLKD_OUTPUT_DIR`. Caminhos relativos são resolvidos a partir do diretório atual. Lotes antigos permanecem no destino anterior.

### Token GitHub

Em [Fine-grained tokens](https://github.com/settings/personal-access-tokens/new), crie um token de leitura com validade definida. Configure `GITHUB_TOKEN` no arquivo local. Sem token, a cota da API é compartilhada pelo endereço IP.

## Comandos

```bash
postlkd                       # menu interativo
postlkd configurar            # preferências editoriais
postlkd pasta                # destino dos documentos
postlkd criar                 # assistente interativo
postlkd historico             # consultar lotes
postlkd gerenciar             # retomar ou excluir conteúdos
postlkd providers            # listar provedores
```

### Automação

```bash
postlkd criar --repo nodejs/node --quantidade 1 --modo educativo \
  --groq-free --autorizar-groq
```

Repita `--repo` para incluir outras fontes. `--foco` define o tema e `--hashtags` limita hashtags. A automação exige confirmação explícita de conta gratuita e autorização de envio à Groq. O comando imprime JSON em stdout e progresso em stderr. Retorna código diferente de zero em caso de falha ou pendências. Use `postlkd criar --help` para opções.

### RAG e perguntas

```bash
docker compose up -d          # execute na pasta do projeto
postlkd readme nodejs node
postlkd ask "Como instalo as dependências?" -p groq
postlkd ask                  # chat interativo
```

A criação de posts usa Chroma apenas quando o contexto exige recuperação. Os comandos `readme` e `ask` precisam de Chroma.

## Desenvolvimento e validação

```bash
npm run dev -- --help
npm run typecheck
npm test
npm run build
npm pack --dry-run
```

## Comandos de documentação

CLI em TypeScript que ingere READMEs de repositórios do GitHub em um banco
vetorial (Chroma) e responde perguntas sobre eles usando o LLM **gratuito** da
sua escolha.

O projeto foi pensado para ser modular: o provedor de LLM é selecionável em
tempo de execução (Groq, Gemini, Ollama ou OpenRouter) sem alterar o pipeline de
RAG nem reindexar os documentos.

## Funcionalidades

- Busca do `README.md` diretamente pela API do GitHub (token opcional).
- Chunking do markdown com `RecursiveCharacterTextSplitter`.
- Embeddings gerados localmente com HuggingFace (`Xenova/all-MiniLM-L6-v2`).
- Armazenamento vetorial no Chroma (via Docker).
- Fluxo RAG com recuperação dos 4 chunks mais relevantes.
- Adapter de LLM plugável, com import dinâmico do SDK do provider escolhido.
- CLI com os comandos `readme`, `ask` e `providers`.

## Estrutura do projeto

```
src/
├── index.ts                 # entrypoint da CLI (commander)
├── cli/
│   ├── readme.ts            # indexa o README de um repositório
│   ├── ask.ts               # faz perguntas / modo interativo
│   └── providers.ts         # lista providers e modelos gratuitos
├── github/
│   ├── client.ts            # cliente axios da API do GitHub
│   ├── insume.ts            # busca o README
│   └── processContent.ts    # chunk + ingest no vector store
├── core/
│   ├── embeddings.ts        # embeddings HuggingFace
│   ├── vectorstore.ts       # cliente Chroma
│   ├── rag-chain.ts         # prompt -> LLM -> parser
│   ├── chat.ts              # retriever + resposta
│   └── llm/
│       ├── types.ts         # contrato do adapter
│       ├── factory.ts       # resolve provider/modelo
│       ├── groq.ts
│       ├── gemini.ts
│       ├── ollama.ts
│       └── openrouter.ts
├── config/config.ts         # configuração via .env
└── types/index.ts           # tipos compartilhados
```

### Requisitos dos comandos de documentação

- Node.js 22+
- Docker (para subir o Chroma) ou uma instância do Chroma acessível
- Uma API key de pelo menos um provider — **ou** Ollama rodando localmente

## Instalação

```bash
git clone <url-do-repositorio>
cd Postlkd
npm ci
cp .env.example .env
# edite o .env e preencha a chave do provider desejado
```

## Configuração (`.env`)

| Variável             | Descrição                                             | Padrão                             |
| -------------------- | ----------------------------------------------------- | ---------------------------------- |
| `LLM_PROVIDER`       | Provider padrão: `groq`, `gemini`, `ollama`, `openrouter` | `groq`                         |
| `LLM_MODEL`          | Modelo específico (vazio usa o padrão do provider)    | —                                  |
| `LLM_TEMPERATURE`    | Temperatura do modelo                                 | `0`                                |
| `GROQ_API_KEY`       | Chave da Groq                                         | —                                  |
| `GOOGLE_API_KEY`     | Chave do Google Gemini (AI Studio)                    | —                                  |
| `OPENROUTER_API_KEY` | Chave do OpenRouter                                   | —                                  |
| `OLLAMA_BASE_URL`    | Endpoint do Ollama local                              | `http://localhost:11434`           |
| `OPENROUTER_BASE_URL`| Endpoint do OpenRouter                                | `https://openrouter.ai/api/v1`     |
| `CHROMA_URL`         | URL do Chroma                                         | `http://localhost:8000`            |
| `CHROMA_COLLECTION`  | Nome da coleção no Chroma                             | `first-rag`                        |
| `GITHUB_TOKEN`       | Token fine-grained de leitura para a API do GitHub; recomendado para evitar o limite anônimo | — |

## Uso

1. Suba o Chroma:

```bash
docker compose up -d
```

2. Indexe o README de um repositório:

```bash
npm run dev -- readme <owner> <repo>
# exemplo:
npm run dev -- readme nodejs node
```

3. Faça perguntas:

```bash
# usando o provider padrão do .env
npm run dev -- ask "Como instalo as dependências?"

# escolhendo provider/modelo na hora
npm run dev -- ask "Como instalo as dependências?" -p gemini
npm run dev -- ask "Como instalo as dependências?" -p ollama -m llama3.2

# modo interativo (digite "sair" para encerrar)
npm run chat
```

4. Descubra providers e modelos gratuitos disponíveis:

```bash
npm run dev -- providers
```

### Scripts

| Script              | Descrição                                  |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Executa a CLI via `tsx`                    |
| `npm run chat`      | Abre o chat interativo                     |
| `npm run build`     | Compila para `dist/` com `tsc`             |
| `npm run typecheck` | Checagem de tipos sem emitir arquivos      |

## Providers suportados

Todos focados em opções gratuitas:

| Provider     | Exemplos de modelos gratuitos                                     | API key |
| ------------ | ---------------------------------------------------------------- | ------- |
| `groq`       | `openai/gpt-oss-20b` | Sim     |
| `gemini`     | `gemini-2.0-flash`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`  | Sim     |
| `ollama`     | `llama3.1`, `llama3.2`, `qwen2.5`, `mistral`, `phi3`             | Não     |
| `openrouter` | modelos com sufixo `:free`                                       | Sim     |

Para o Ollama, tenha o serviço rodando (`ollama serve`) e baixe o modelo
(`ollama pull llama3.2`).

## Como funciona

```
readme <owner> <repo>   →  GitHub API  →  chunking  →  embeddings  →  Chroma
ask "<pergunta>"        →  embed pergunta  →  top-4 no Chroma  →  prompt + LLM  →  resposta
```

O índice vetorial é independente do LLM: trocar de provider não exige
reindexar os READMEs.

## Licença

Distribuído sob a licença definida no arquivo `LICENSE`.
