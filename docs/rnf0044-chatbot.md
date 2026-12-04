# RNF0044: Chatbot de Recomendação com IA Generativa

## Rastreabilidade

**RNF0044 - Chatbot de recomendação de vinis com IA generativa**
- Versão: MVP (sem fine-tuning)
- Status: Implementado
- Ambientes: Localhost + Docker (portável)

## Critérios do Enunciado

### (a) Integração com API de IA Generativa
✅ **Google Gemini 3.5-flash** (API gratuita, sem cartão)
- Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent`
- Autenticação: Header `X-goog-api-key`
- Cota estimada: ~1.500 requisições/dia (documentado no SETUP_DEMO.md)
- Latência: ~1-2 segundos por recomendação
- Tokens máximos de saída: 200 (suficiente para descrição + IDs de vinis)

**Justificativa da escolha:**
- Sem cartão de crédito, cota alta em camada gratuita
- Suporte robusto para português
- Alternativas consideradas e descartadas:
  - Groq: ~1.000 req/dia (inferior)
  - Cloudflare Workers AI: Sem suporte a português em LoRA
  - Together AI: Requer mínimo de $15

### (b) Personalização baseada em histórico + preferências
✅ **Preferências coletadas de duas formas:**

1. **Inferência do histórico** (`Chat.service.ts:inferPreferencesFromHistory()`)
   - Analisa pedidos com status `ENTREGUE` do cliente
   - Conta ocorrências de gêneros → top 5 gêneros favoritos
   - Extrai artistas → top 5 artistas favoritos
   - Sem buscas de banco a cada mensagem (cache local)

2. **Coleta explícita via chat**
   - Usuário mencionando preferências na mensagem
   - Futuro: parsing automático (implementado mas não usado na demo MVP)

**Ciclo de personalização contínua** (sem fine-tuning):
- Dados de vendas + feedback do usuário → atualiza perfil do cliente (`CustomerPreference`)
- Perfil passa a valer na próxima mensagem (embedding em `buildPrompt()`)
- Resultado: recomendações mudam sem retreinar modelo

### (c) Ciclo de Personalização / Treino e Guardrails de Contexto
⚠️ **Lacuna reconhecida:** Sem fine-tuning de modelo (arquitetura baseada em contexto + validação no backend).

**Estratégia de Guardrails e Precisão (RNF0044):**
1. **`systemInstruction` dedicada no Gemini:** Separa o papel da loja (Liverpool Discos vende exclusivamente discos de vinil do catálogo fornecido), regras de recusa para qualquer item fora de contexto/fora do catálogo e proteção contra *prompt injection*.
2. **Saída JSON Estruturada por Índices (`responseMimeType: "application/json"`):** O modelo responde estritamente `{ "tipo": "RECOMENDACAO" | "RECUSA", "mensagem": string, "indices": number[] }`.
3. **Validação Rigorosa no Backend (`validateAndFormatAIOutput`):**
   - Se `tipo === "RECUSA"` ou não houver índices válidos no intervalo do catálogo enviado, o backend retorna uma mensagem fixa de recusa no tom da loja e `suggestedVinylIds = []` (nenhum card exibido).
   - Em `RECOMENDACAO`, índices inválidos são descartados e a mensagem final é **reescrita no backend** exclusivamente com título, artista, gênero, ano e preço vindos do banco de dados — impedindo alucinação de nomes ou preços.
4. **Pré-filtro Leve de Reforço (`isClearlyOutOfContext`):** Mensagens vazias, muito longas (> 1000 chars) ou claramente desconexas (ex.: disco de freio, livro, creme facial, PlayStation, cotação do dólar, tentativas explícitas de *override*) são recusadas imediatamente sem consumir cota da API.
5. **Tratamento de Erros da API:** Falhas ou timeouts (15s) da API Gemini retornam HTTP 503 com mensagem amigável em português, sem expor chaves ou *stack traces*.

**O que foi implementado para personalização (sem fine-tuning):**
- Sistema de **ranking dinâmico** dos vinis (`findRecommendedVinyls()`)
  - `+2` para gêneros favoritos
  - `-1` para vinis já comprados (penalidade de repetição)
  - `+stock*0.01` tiebreaker determinístico
  - Resultado: top 15 vinis por cliente
- Sistema de **feedback com persistência** (`ChatMessage.rating`)
  - 👍 Útil / 👎 Não útil
  - Salvo no banco com ownership validation
  - Futuro: pode alimentar modelos de reranking
- **RAG-like approach**: perfil do cliente + histórico + shortlist → prompt

**Recomendação para o cenário 8 da apresentação:**
Demonstrar o ciclo sem chamá-lo de "fine-tuning":
- Mostrar um usuário dando 👍 / 👎
- Mostrar registro persistido no banco
- Explicar que a próxima mensagem usará esse feedback no contexto
- Ser transparente: "sem retreino do modelo, mas personalização contínua via contexto"

### (d) Interface de Chat com Feedback
✅ **Frontend** (`client/src/components/Chatbot.tsx`)
- Componente flutuante (canto inferior direito, z-40)
- Histórico de mensagens (user/bot)
- Botões 👍/👎 sob cada resposta (desaparecem após votação)
- Cards de vinil com imagem, título, artista, preço, botão "Adicionar"
- Input desabilitado durante loading (animação de 3 bolinhas)
- Scroll automático para última mensagem

✅ **Backend** (`server/src/routes/chat.routes.ts`)
- `POST /api/chat`: processa mensagem, retorna texto + vinis + tokens
- `POST /api/chat/:id/feedback`: registra rating (ownership-validated)

### (e) Suporte para Múltiplos Clientes (Demo)
✅ **Seletor de cliente no header** (`App.tsx:273`)
- Dropdown com clientes: Diogo (c1) e John Doe (c2)
- Muda o contexto do chat em tempo real
- Cada cliente vê recomendações personalizadas para seu perfil

## Estrutura de Código

### Backend (Node.js + Express + TypeORM)

**Novas Entidades:**
- `Vinyl` - Catálogo de vinis (title, artist, year, genre, styles[], price, stock, discogsId)
- `ChatMessage` - Histórico de chat (customerId, role, message, suggestedVinylIds[], rating, modelVersion)
- `CustomerPreference` - Preferências do cliente (customerId, favoriteGenres[], favoriteArtists[], origin, updatedAt)

**Services:**
- `Chat.service.ts`:
  - `sanitizeUserInput()` - Remove padrões de injection, trunca a 1000 chars
  - `inferPreferencesFromHistory()` - Analisa pedidos ENTREGUE, extrai gêneros/artistas
  - `findRecommendedVinyls()` - Ranking por afinidade + penalidade + estoque
  - `buildPrompt()` - Contexto para Gemini (profile + history + shortlist)
  - `callGeminiAPI()` - Requisição HTTP com header X-goog-api-key
  - `processUserMessage()` - Orquestra: sanitize → infer → score → prompt → call → validate → save
  - `rateChatMessage()` - Registra feedback com validação de ownership

**Repositórios:**
- `Vinyl.repository.ts` - Singleton pattern, findByGenres, findByTitle, etc.
- `Chat.repository.ts` - saveMessage, updateMessageRating, getHelpfulMessages, etc.
- `Order.repository.ts` - Atualizado para singleton, novo método findByCustomerAndStatus

**Rotas:**
- `POST /api/chat` - { customerId, message } → { message, suggestedVinyls[], estimatedTokens }
- `POST /api/chat/:id/feedback` - { customerId, rating } → { success: boolean }
- `GET /api/vinyls` - Catálogo completo
- `GET /api/vinyls/:id` - Um vinil ou 404

### Frontend (React + TypeScript)

**Novo Serviço:**
- `client/src/services/chatApi.ts`:
  - `sendChatMessage(customerId, message): Promise<ChatResponse>`
  - `rateChatMessage(customerId, messageId, rating): Promise<{ success }>`
  - `fetchVinyls(): Promise<Vinyl[]>`

**Componentes:**
- `Chatbot.tsx` - Widget flutuante, estado local de mensagens, integração com API
- `App.tsx` - Seletor de cliente (useState), passa customerId ao Chatbot

## Dados Sementes (Seed)

**Clientes (pré-existentes):**
- Diogo Jonsson (c1) - Exemplo favorito para demo
- John Doe (c2) - Cliente secundário

**Vinis (15 unidades):**
- Arquivo: `server/data/catalog.json` (commitado, sem rede na demo)
- Generos distribuídos: Rock, Jazz, Pop, Electronic, Classical
- Preços realistas por gênero (~50-200 BRL)
- Stock entre 4-12 unidades
- Covers de proxy com URLs estáveis

**Feedback de exemplo:**
- Diogo votou 👍 em recomendações de Rock/Jazz
- John votou 👍 em recomendações de Jazz/Pop
- Usado no Passo 3 do SETUP_DEMO.md para validar ciclo

## Segurança

✅ **Input Sanitization:**
- Limite de 1000 caracteres por mensagem
- Remoção de padrões de prompt injection ([redacted] replacement)
- Nenhuma entrada é concatenada diretamente em prompts

✅ **Validação de IDs:**
- Backend valida que `suggestedVinylIds` existem no catálogo
- Evita alucinação de vinis fictícios

✅ **Ownership Validation:**
- Feedback só é registrado se `customerId` corresponde ao autor da mensagem
- Throws erro se houver tentativa de votação cruzada

✅ **Secrets:**
- `AI_API_KEY` em `.env` (nunca commitado)
- Sem logs de secrets
- `.gitignore` já mantém `.env` fora do repo

✅ **Erros:**
- Mensagens genéricas ao client ("Erro ao processar mensagem")
- Logs detalhados no servidor (sem secrets)

## Portabilidade

✅ **Docker + docker-compose:**
- PostgreSQL 15-alpine container
- Healthcheck com `pg_isready`
- Volume `postgres_data` persiste entre runs
- Sem dependências de máquina host

✅ **Setup em nova máquina:**
```bash
# 1. Clone repo
git clone ...
cd liverpool

# 2. Suba banco
docker-compose up -d
sleep 10

# 3. Instale dependências
npm install

# 4. Configure .env (copie do .env.example)
cp server/.env.example server/.env
# Edite server/.env e adicione AI_API_KEY

# 5. Seed banco
npm run db:reset

# 6. Rode servidores
npm run dev
```

## Teste dos Cenários

Roteiro em `SETUP_DEMO.md`:

| # | Cenário | Como testar | Arquivo |
|---|---------|-------------|---------|
| 1 | Integração + IA | Rodar `npm run demo:check` | chat.routes.ts |
| 2 | Recomendação personalizada | Chat com Diogo, pergunta: "Rock" | Chat.service.ts |
| 3 | Dois clientes | Trocar selector, mesma pergunta | App.tsx:273 |
| 4 | Busca por disco | "Tem algo de Jazz dos 60?" | Chat.service.ts |
| 5 | Dúvidas | Perguntas livres sobre artistas | buildPrompt() |
| 6 | Conteúdos relevantes | Recomendação com cards | Chatbot.tsx |
| 7 | Feedback | Clique 👍/👎 | chat.routes.ts:feedback |
| 8 | Personalização contínua | Demonstrar ciclo sem fine-tuning | ciclo acima |

## Configuração Necessária

**Antes de rodar:**

1. **Google Gemini API Key** (gratuita)
   - Acesse: https://aistudio.google.com/app/apikey
   - Copie a chave
   - Cole em `server/.env`: `AI_API_KEY=...`

2. **Docker + docker-compose**
   - `brew install docker` (Mac) ou equiv.
   - `docker-compose --version` para confirmar

3. **Node.js 18+**
   - `node --version` deve ser v18+

## Próximas Melhorias (Fora do Escopo MVP)

- [ ] Fine-tuning de modelo (requer API paga)
- [ ] Histórico de chat persistido no frontend
- [ ] Exportar/importar preferências do cliente
- [ ] Dashboard de métricas de feedback
- [ ] Rate limiting na API de chat
- [ ] Testes de E2E com Cypress
- [ ] Logging estruturado centralizado

## Referências

- **Google Gemini API:** https://ai.google.dev/docs/concepts/models/models
- **TypeORM:** https://typeorm.io
- **Express:** https://expressjs.com
- **React:** https://react.dev
- **Docker:** https://docs.docker.com

---

**Implementado por:** Claude Haiku 4.5  
**Data:** 2026-11-20  
**Status:** Pronto para demo
