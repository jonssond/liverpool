# Liverpool Discos

E-commerce platform for vinyl records with AI recommendations, sales analytics, and order management.

## Quick Start

```bash
# 1. Clone and enter directory
cd liverpool

# 2. Install dependencies
npm install

# 3. Start database
docker-compose up -d

# 4. Reset database with seed
npm run db:reset

# 5. Run application
npm run dev
```

**Access:**
- Frontend: http://localhost:5173
- Backend: http://localhost:3001

## Requirements

- Node.js 18+
- Docker & Docker Compose
- npm (comes with Node.js)

Optional: Google Gemini API key (for chatbot)

## Commands

### Root

```bash
npm run dev              # Start frontend + backend
npm run build            # Production build
npm run db:reset         # Reset database with seed
npm run db:drop          # Clear database
npm run db:health        # Check database connection
```

### Server (`cd server`)

```bash
npm run dev              # Start backend (port 3001)
npm run build            # Compile TypeScript
npm run start            # Run compiled server
```

### Client (`cd client`)

```bash
npm run dev              # Start frontend (port 5173)
npm run build            # Production build
npm run cypress:run      # Run E2E tests
npm run cypress:open     # Interactive test runner
npm run lint             # Lint code
```

## Environment

Create `server/.env`:

```
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=liverpool

AI_API_KEY=your-gemini-key
AI_MODEL=gemini-2.0-flash

ADMIN_TOKEN=admin-secret-token
```

Default database credentials are for local development only.

## Features

**Chatbot (AI):** Ask for vinyl recommendations by genre, artist, or era. Ratings saved per customer.

**Sales Analytics:** View sales by category and date range. Query delivered orders only.

**Store:** Browse 240 vinyl records. Add to cart, checkout with multiple cards. Coupon system with exchange coupon generation.

**Admin:** Manage orders, track status, view analytics.

## Tests

```bash
# Start app first
npm run dev

# In another terminal
cd client
npm run cypress:run
```

14 E2E tests covering cart, checkout, orders, coupons, analytics, chatbot.

## Troubleshooting

**Database won't connect:**
```bash
docker-compose down -v
docker-compose up -d
sleep 10
npm run db:health
```

**Port already in use:**
```bash
# Kill process on port 3001
lsof -ti:3001 | xargs kill -9

# Or use different port
PORT=3002 npm run dev
```

**TypeScript errors:**
```bash
rm -rf server/node_modules client/node_modules
npm install
```

**Vinyls not loading:**
Catalog seed data is included. If missing, run `npm run db:reset`.

**Chatbot errors:**
Check `server/.env` has valid `AI_API_KEY`. Without a key, endpoint returns 503.

## Project Structure

```
liverpool/
├── client/           # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── screens/
│   │   ├── services/
│   │   └── App.tsx
│   └── cypress/
├── server/           # Express backend
│   ├── src/
│   │   ├── entities/
│   │   ├── services/
│   │   ├── controllers/
│   │   ├── routes/
│   │   └── database/
│   └── data/
├── docker-compose.yml
└── package.json
```

## Tech Stack

- React 18 + TypeScript + Vite + Tailwind
- Express + TypeORM + PostgreSQL 15
- Google Gemini API
- Cypress E2E tests
