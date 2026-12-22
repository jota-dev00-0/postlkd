# Postlkd

CLI para criar rascunhos de LinkedIn a partir de Markdown de repositórios GitHub públicos. Cada post tem texto, hashtags, prompt copiável de imagem e fontes.

## Como rodar

Pré-requisitos: Node.js 22+ e npm. Para modo RAG (contexto grande/Q&A), Docker com a porta 8000 livre.

```bash
npm ci
cp .env.example .env   # defina GROQ_API_KEY (conta Groq Free)
npm run build
node dist/index.js      # menu interativo
```

Modo desenvolvimento (sem build): `npm run dev -- <comando>`.

### Token para consultar o GitHub

Crie um **personal access token (fine-grained)** em [GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens](https://github.com/settings/personal-access-tokens/new). Dê um nome e uma data de expiração; para este MVP, que lê somente repositórios públicos, mantenha o acesso de leitura e não conceda permissões de escrita. Copie o token ao criá-lo e preencha `GITHUB_TOKEN=` no arquivo `.env` local. Não coloque o valor em `.env.example` nem faça commit do `.env`.

O token é usado automaticamente nas consultas à API do GitHub. Sem ele, as requisições públicas compartilham o limite do endereço IP, e a descoberta pode parar antes de encontrar Markdown. Se a cota já se esgotou, configure o token e execute `criar` novamente.

## Comandos (CLI)

| Comando | O que faz |
| --- | --- |
| `node dist/index.js` | Abre o menu (Criar, Consultar lotes, Gerenciar, Configurações) |
| `node dist/index.js criar` | Gera posts a partir de repositórios GitHub públicos |
| `node dist/index.js historico` | Lista lotes e abre o Markdown gerado |
| `node dist/index.js gerenciar` | Exclui conteúdos ou retoma posts pendentes |
| `node dist/index.js configurar` | Salva preferências (idioma, tom, público, tamanho) |
| `node dist/index.js readme <owner> <repo>` | Indexa o README no Chroma (para Q&A/RAG) |
| `node dist/index.js ask "pergunta" [-p provider] [-m modelo]` | Pergunta sobre docs indexados |
| `node dist/index.js providers` | Lista providers/modelos disponíveis |
| `npm run chat` | Chat RAG interativo |

Após `npm link`, troque `node dist/index.js` por `postlkd`.

## Exemplos

```bash
# Gerar posts (não precisa indexar antes: a descoberta de Markdown é automática)
node dist/index.js criar
# informe: facebook/react   (ou URL; vários separados por espaço)
# os rascunhos saem em output/post-AAAA-WNN/content/

# Consultar/gerenciar lotes
node dist/index.js historico
node dist/index.js gerenciar

# Fluxo Q&A sobre README (requer Chroma)
docker compose up -d
node dist/index.js readme vercel next.js
node dist/index.js ask "Como instalo as dependências?" -p groq
npm run chat
```

Notas: o gerador usa `openai/gpt-oss-20b` (Groq) e pede autorização antes do envio. O Chroma só é necessário quando os arquivos ultrapassam o orçamento de contexto ou para os comandos `readme/ask/chat`. Os lotes ficam em `output/post-AAAA-WNN/content/`; edite o Markdown no seu editor e use **Gerenciar conteúdos** para retomar pendentes.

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
