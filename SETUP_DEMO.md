# Setup para Demonstração - Chatbot RNF0044

## Pré-requisitos
- Node.js 18+ (verifique: `node --version`)
- npm (verifique: `npm --version`)
- PostgreSQL rodando (use `docker-compose up -d`)
- Chave do Google Gemini (veja abaixo)

## Passo 1: Preparar banco de dados

```bash
# Subir PostgreSQL
docker-compose up -d

# Aguarde 10 segundos para o banco estar pronto
sleep 10

# Verificar se o banco está pronto
npm run db:health
```

## Passo 2: Instalar dependências

```bash
npm install
```

## Passo 3: Configurar variáveis de ambiente

```bash
# O arquivo .env já deve estar em server/.env com:
# DB_HOST=localhost
# DB_PORT=5432
# DB_USER=postgres
# DB_PASSWORD=postgres
# DB_NAME=liverpool
# ADMIN_TOKEN=admin-secret-token
# AI_API_KEY=<sua chave do Gemini aqui>
# AI_MODEL=gemini-3.5-flash

# Se não existir, cria:
cat > server/.env << 'EOF'
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=liverpool
ADMIN_TOKEN=admin-secret-token
AI_API_KEY=REDACTED
AI_MODEL=gemini-3.5-flash
EOF
```

## Passo 4: Seed do banco e catálogo de vinis

```bash
# Reset e seed
npm run db:reset

# (Opcional) Atualizar catálogo da API Discogs
# npx ts-node server/src/scripts/import-discogs.ts <SEU_TOKEN_DISCOGS>
```

## Passo 5: Verificar o setup

```bash
npm run demo:check
```

Deve retornar:
- ✅ Banco conectado
- ✅ Catálogo com vinis
- ✅ Chamada à IA funcionando
- ✅ Feedback gravável

## Passo 6: Rodar a aplicação

```bash
# Terminal 1: Backend (porta 3001)
npm run dev

# Terminal 2: Frontend (porta 5174)
cd client && npm run dev
```

## Teste dos Cenários

### Cenário 1: Recomendação personalizada
1. Abra http://localhost:5174
2. Clique no ícone de chat (canto inferior direito)
3. Mude o cliente (seletor no header)
4. Pergunte: "Recomende um disco de Rock"

### Cenário 2: Busca por disco
1. Pergunte: "Tem algo de Jazz dos anos 60?"

### Cenário 3: Feedback
1. Clique em 👍 ou 👎 na resposta
2. Verifique no banco: `SELECT * FROM chat_messages WHERE rating IS NOT NULL;`

## Troubleshooting

**"AI_API_KEY não configurada"**
- Verifique se `.env` existe em `server/`
- Teste a chave: `curl "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent" -H 'X-goog-api-key: <SUA_CHAVE>' -H 'Content-Type: application/json' -X POST -d '{"contents":[{"parts":[{"text":"Olá"}]}]}'`

**"Catálogo vazio"**
- Rode: `npm run db:reset` para executar o seed
- Verifique: `psql -U postgres -d liverpool -c "SELECT COUNT(*) FROM vinyls;"`

**"Erro de conexão com IA"**
- Verifique internet
- Verifique chave do Gemini (válida por 30 dias)
- Cheque logs do server: `npm run dev`

## Próximas rodadas (após 1º teste)

```bash
# Se a IA ficou lenta, tente depois de 1 hora

# Para retreinar (se implementar fine-tuning):
npm run ml:retrain
```

## Parar o banco

```bash
docker-compose down
```

---

**Pronto!** A demonstração está configurada para os 8 cenários do professor.
