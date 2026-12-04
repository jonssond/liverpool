# Liverpool Discos - E-Commerce Platform

A full-stack e-commerce platform for selling vinyl records with AI-powered recommendations, sales analytics, and comprehensive order management.

**Live Features:**
- 🎧 AI Chatbot with personalized recommendations (RNF0044)
- 📊 Sales analytics by category with line charts (RF0055)
- 🛒 Shopping cart and checkout flow
- 👥 Customer and order management
- 💳 Multiple payment methods and coupon system

---

## Table of Contents

- [Quick Setup (New Machine)](#quick-setup-new-machine)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Database Setup](#database-setup)
- [Running the App](#running-the-app)
- [Testing](#testing)
- [Features & Implementation](#features--implementation)
- [Troubleshooting](#troubleshooting)

---

## Quick Setup (New Machine)

**Complete setup in 5 minutes:**

```bash
# 1. Clone repo (if needed) and enter directory
cd liverpool

# 2. Install all dependencies
npm install

# 3. Start Docker PostgreSQL
docker-compose up -d

# 4. Wait for database to be ready
sleep 10

# 5. Reset database with seed data
npm run db:reset

# 6. Run the application (from root)
npm run dev
```

**Access:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

---

## Prerequisites

### Required

- **Node.js** 18+ ([download](https://nodejs.org))
  ```bash
  node --version  # Should be v18.0.0 or higher
  ```
- **Docker & Docker Compose** ([download](https://www.docker.com/products/docker-desktop))
  ```bash
  docker --version
  docker-compose --version
  ```
- **npm** (comes with Node.js)
  ```bash
  npm --version
  ```

### Optional (for AI Chatbot)

- **Google Gemini API Key** (free tier)
  - Get key at: https://ai.google.dev/
  - Used for personalized vinyl recommendations
  - **Already configured in `.env` for demo**

### Optional (for Vinyl Catalog Update)

- **Discogs API Token** (free, requires account)
  - Get token at: https://www.discogs.com/settings/developers
  - Used to import real vinyl records with cover images

---

## Installation

### Step 1: Install Dependencies

```bash
# From root directory
npm install

# This installs dependencies for root, server, and client
# (see package.json with npm workspaces)
```

### Step 2: Create Environment File

```bash
# Create server/.env with database and AI config
cat > server/.env << 'EOF'
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=liverpool

# AI (Gemini)
AI_API_KEY=your-gemini-api-key-here
AI_MODEL=gemini-2.0-flash

# Admin
ADMIN_TOKEN=admin-secret-token
EOF
```

**Note:** The AI key provided is for demo purposes only. For production, generate your own at https://ai.google.dev/

---

## Database Setup

### Start PostgreSQL

```bash
# Start Docker container
docker-compose up -d

# Verify it's ready (wait for "healthy")
docker-compose ps
```

### Initialize Database

```bash
# Option 1: Full reset with seed data (recommended first time)
npm run db:reset

# Option 2: Just seed (if DB already exists)
npm run db:seed

# Option 3: Drop all data
npm run db:drop

# Verify data loaded
npm run db:health
```

### Database Includes

**Seeded automatically:**
- 2 test customers (Diogo Jonsson, John Doe)
- 240 vinyl records with Discogs metadata and cover images
- 7 coupons (promotional and exchange)
- Customer addresses and credit cards

**Default test users:**

| Name | Email | Access |
|------|-------|--------|
| Diogo Jonsson | diogo@example.com | Customer portal + Chat |
| John Doe | john.doe@example.com | Customer portal + Chat |
| — | (use header selector) | Admin panel |

---

## Running the App

### Development Mode (Recommended)

```bash
# From root directory
npm run dev

# This runs both server and client concurrently:
# - Backend: http://localhost:3001 (Express + TypeORM)
# - Frontend: http://localhost:5175 (Vite + React)
```

### Manual Start (if preferred)

```bash
# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend (new terminal)
cd client
npm run dev
```

### Production Build

```bash
# Build both
npm run build

# Start production server
cd server
npm run start
```

---

## Testing

### Run E2E Tests (Cypress)

```bash
# Start the application first (npm run dev)

# Terminal 2: Run tests
cd client
npm run cypress:run      # Headless mode
npm run cypress:open     # Interactive UI
```

**Test Coverage:**
- Shopping cart operations
- Checkout flow with multiple payment methods
- Order creation and status management
- Coupon validation and surplus exchange
- Sales analytics queries
- Chatbot recommendations and feedback

**Current Status:** 14/14 tests passing ✅

---

## Features & Implementation

### 1. AI Chatbot (RNF0044) - Personalized Recommendations

**What it does:**
- Personalized vinyl recommendations based on purchase history
- Understands customer preferences from chat
- Persistent rating system (👍 Helpful / 👎 Not helpful)
- Learns from customer feedback across sessions

**How to use:**
1. Open app → Click chat icon (bottom right)
2. Switch customer using header dropdown (Diogo or John)
3. Ask: "Recomende um disco de Rock" or "Tem jazz dos anos 60?"
4. Rate recommendations with 👍 or 👎
5. Click "Adicionar ao carrinho" to add to cart

**Technical:**
- API: `POST /api/chat` - Send message with customer context
- Backend: Gemini 3.5-flash (free tier) generates responses
- Personalization: Uses purchase history + user preferences + feedback
- No model fine-tuning (uses RAG-like approach with customer profile)

### 2. Sales Analytics (RF0055) - Category Performance

**What it does:**
- Query sales by category over date range
- Compare multiple categories side-by-side
- Line chart visualization with monthly aggregation
- Filter for DELIVERED orders only

**How to use:**
1. Navigate to Admin panel
2. Click "Análise de Vendas"
3. Select categories and date range
4. View chart and detailed table

**Technical:**
- API: `GET /api/analytics/sales` - Aggregates delivered orders
- Performance: < 1 second response time (RNF0011)
- Database: Optimized query with category grouping

### 3. Vinyl Catalog - Real Records from Discogs

**What it does:**
- 240 vinyl records with real metadata
- High-quality cover images (600x600px from Discogs)
- 8 genres: Rock, Jazz, Pop, Electronic, Classical, Funk/Soul, Hip Hop, Reggae
- Deterministic pricing by genre

**Update catalog with live Discogs data:**

```bash
# Requires Discogs API token (get at: https://www.discogs.com/settings/developers)
npx tsx server/src/scripts/import-discogs.ts YOUR_DISCOGS_TOKEN

# Then reset database to reload
npm run db:reset
```

**Current catalog includes:** Pink Floyd, Miles Davis, The Beatles, Björk, John Coltrane, and 235 more titles.

### 4. E-Commerce Core

**Shopping & Checkout:**
- Browse vinyl catalog with cover images
- Add to cart with quantity selection
- Multiple payment methods (credit cards)
- Delivery + billing address
- Coupon/discount application

**Order Management:**
- Track order status (EM PROCESSAMENTO → ENTREGUE)
- Exchange/refund coupons
- Order history by customer
- Admin dashboard for all orders

**Business Rules:**
- Minimum R$ 10 per card (unless coupon applied)
- Coupon surplus generates exchange coupon
- Inventory tracking and stock limits
- Exchange coupon generation on refunds

---

## Project Structure

```
liverpool/
├── client/                      # React frontend (Vite)
│   ├── src/
│   │   ├── components/         # Reusable UI components
│   │   ├── screens/            # Page components
│   │   ├── services/           # API client services
│   │   │   ├── chatApi.ts      # Chatbot API calls
│   │   │   ├── salesAnalyticsApi.ts
│   │   │   └── ...
│   │   └── App.tsx             # Main app with routing
│   ├── cypress/e2e/            # E2E tests
│   └── package.json
│
├── server/                      # Express backend (Node.js)
│   ├── src/
│   │   ├── index.ts            # Express app + routes
│   │   ├── entities/           # Database models
│   │   │   ├── Vinyl.entity.ts
│   │   │   ├── ChatMessage.entity.ts
│   │   │   └── ...
│   │   ├── repositories/       # Data access layer
│   │   ├── services/           # Business logic
│   │   ├── controllers/        # Route handlers
│   │   ├── routes/             # Express routes
│   │   ├── database/           # DB config & scripts
│   │   │   ├── data-source.ts
│   │   │   └── seed-vinyls.ts
│   │   └── scripts/
│   │       └── import-discogs.ts # Catalog importer
│   ├── data/
│   │   └── catalog.json        # Vinyl data (Discogs)
│   └── package.json
│
├── docker-compose.yml          # PostgreSQL 15
├── package.json               # Root workspace config
└── README.md                  # This file
```

---

## Available Commands

### From Root

```bash
npm run dev              # Start frontend + backend (development)
npm run build            # Build both projects for production
npm run db:reset         # Drop and reseed database
npm run db:drop          # Drop all tables
npm run db:health        # Check database connection
npm run demo:check       # Verify setup (DB, catalog, AI, feedback)
```

### Server Only (`cd server`)

```bash
npm run dev              # Start with hot reload (port 3001)
npm run build            # Compile TypeScript
npm run start            # Start compiled server
npm run db:seed          # Seed database
npm run db:drop          # Drop database
npm run db:reset         # Drop and reseed
```

### Client Only (`cd client`)

```bash
npm run dev              # Start dev server (port 5175)
npm run build            # Build for production
npm run preview          # Preview production build
npm run cypress:run      # Run E2E tests (headless)
npm run cypress:open     # Open test runner (interactive)
npm run lint             # Run ESLint
```

---

## Environment Variables

Create `server/.env`:

```bash
# Database (defaults shown)
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=liverpool

# AI Chatbot (Gemini API)
AI_API_KEY=your_key_here
AI_MODEL=gemini-3.5-flash

# Admin access token
ADMIN_TOKEN=admin-secret-token

# Optional: Custom ports
PORT=3001
```

---

## Troubleshooting

### "Cannot connect to database"

```bash
# Check if Docker is running
docker-compose ps

# If not running, start it
docker-compose up -d

# If container is not healthy, reset it
docker-compose down -v
docker-compose up -d
docker-compose exec postgres pg_isready
```

### "Port 3001 already in use"

```bash
# Kill the process using port 3001
lsof -ti:3001 | xargs kill -9

# Or use a different port
PORT=3002 npm run dev
```

### "Database connection failed after docker-compose up"

The database needs ~10 seconds to initialize:

```bash
# Wait and check health
sleep 10
npm run db:health
```

### "Vinyls not loading in frontend"

```bash
# Check if catalog.json exists
ls -la server/data/catalog.json

# If missing, download it (requires Discogs token)
npx tsx server/src/scripts/import-discogs.ts YOUR_DISCOGS_TOKEN

# Then reset database
npm run db:reset
```

### "AI Chatbot returning errors"

```bash
# Verify API key is set
grep AI_API_KEY server/.env

# Test the key with curl
curl "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent" \
  -H 'X-goog-api-key: YOUR_KEY' \
  -H 'Content-Type: application/json' \
  -d '{"contents":[{"parts":[{"text":"test"}]}]}'
```

### "Vite port 5175 already in use"

Vite automatically tries the next port (5176, 5177, etc.). Check the console output for the actual URL.

### "TypeScript build errors"

```bash
# Clear cache and reinstall
cd server && rm -rf node_modules && npm install
cd ../client && rm -rf node_modules && npm install
```

### "npm install fails"

```bash
# Update npm and try again
npm install -g npm@latest
npm install
```

---

## Security Notes

- **API Key:** Gemini API key is committed for demo purposes. For production, use environment variables from a secure vault.
- **Admin Access:** No authentication required for `/admin` routes (demo feature).
- **Database:** Default credentials used (suitable only for local development).
- **Input Sanitization:** Chat messages limited to 1000 chars; injection patterns filtered.

---

## Performance

- **Chatbot Response:** ~2-5 seconds (depends on Gemini latency)
- **Sales Analytics Query:** < 1 second (RNF0011)
- **Page Load:** < 1 second (Vite optimized)
- **Database Queries:** < 100ms (TypeORM optimized)

---

## Contributing

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make changes and test: `npm run dev` + `npm run cypress:run`
3. Ensure tests pass: `npm run cypress:run`
4. Commit with clear message: `git commit -m "feat: add feature"`
5. Push and create PR: `git push origin feature/my-feature`

---

## Tech Stack

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL 15 + TypeORM
- **API:** REST with JSON
- **AI:** Google Gemini 3.5-flash (free tier)
- **Testing:** Cypress E2E
- **Deployment:** Docker + Docker Compose (local)

---

## License

ISC

---

## Support

For issues or questions:
1. Check [Troubleshooting](#troubleshooting) above
2. Review logs: `npm run dev` (shows console output)
3. Verify database: `npm run db:health`
4. Check API: `curl http://localhost:3001/api/health`

**Demo ready!** 🎉 Just follow the [Quick Setup](#quick-setup-new-machine) section.
