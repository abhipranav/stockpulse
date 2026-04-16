# StockPulse — Live Stock Data Platform MVP

Track **US Top 100** and the **full Indian stock market** with live prices, interactive charts, fundamentals, watchlists, and price alerts — all at **$0 infrastructure cost**.

## Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌──────────────┐
│  Next.js 15  │────▶│ Cloudflare Worker │────▶│  Cloudflare  │
│  (Vercel)    │     │  (Hono + TS)      │     │  D1 (SQLite) │
│  shadcn/ui   │     │                   │     │  KV (Cache)  │
└─────────────┘     └──────────────────┘     └──────────────┘
                           │
                    ┌──────┴──────┐
                    │  Yahoo Fin.  │ (primary)
                    │  Alpha Vantage│ (fallback)
                    └─────────────┘
```

## Features

- **Stock Listing** — Browse US Top 100 & NSE stocks with live prices, search, pagination
- **Stock Detail** — Price, change%, 52W range, fundamentals (P/E, ROE, margins, etc.)
- **Interactive Charts** — TradingView Lightweight Charts (1M–5Y ranges)
- **Watchlist** — Add/remove stocks, see live prices
- **Price Alerts** — Set "above"/"below" price alerts, in-app notifications
- **Auth** — Custom JWT + bcrypt, stored in D1
- **Cron Jobs** — Auto-refresh quotes (15min), daily prices, weekly fundamentals, alert checks

## Project Structure

```
stockpulse/
├── backend/                  # Cloudflare Worker
│   ├── wrangler.toml         # Worker config, D1/KV bindings, cron triggers
│   ├── schema.sql            # D1 database schema
│   ├── seed.sql              # US Top 100 + NSE stock seeds
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # Hono app entry + scheduled handler
│       ├── types.ts          # TypeScript interfaces
│       ├── routes/
│       │   ├── auth.ts       # Register, login, /me
│       │   ├── stocks.ts     # List, detail, chart, search
│       │   ├── watchlist.ts  # CRUD watchlist
│       │   └── alerts.ts     # CRUD alerts + notifications
│       ├── services/
│       │   ├── yahoo-finance.ts  # Yahoo Finance API + Alpha Vantage fallback
│       │   └── cache.ts         # KV cache helpers
│       ├── middleware/
│       │   └── auth.ts       # JWT verification middleware
│       ├── utils/
│       │   └── jwt.ts       # Sign/verify JWT using Web Crypto
│       └── cron/
│           └── index.ts      # Scheduled handler: refresh & alert checks
│
└── frontend/                 # Next.js 15 (Vercel)
    ├── package.json
    ├── tsconfig.json
    ├── tailwind.config.ts
    ├── next.config.ts
    ├── components.json       # shadcn/ui config
    └── src/
        ├── app/
        │   ├── layout.tsx    # Root layout with header/footer
        │   ├── page.tsx      # Home page
        │   ├── stocks/
        │   │   ├── page.tsx          # Stock listing
        │   │   └── [symbol]/page.tsx # Stock detail
        │   ├── watchlist/page.tsx
        │   ├── alerts/page.tsx
        │   └── auth/
        │       ├── login/page.tsx
        │       └── register/page.tsx
        ├── components/
        │   ├── common/
        │   │   ├── header.tsx
        │   │   └── footer.tsx
        │   └── stocks/
        │       └── stock-table.tsx
        ├── stores/
        │   └── auth.ts       # Zustand auth store
        └── lib/
            └── utils.ts      # cn(), apiFetch(), formatters
```

## Setup & Local Development

### Prerequisites

- Node.js 18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (`npm install -g wrangler`)
- Cloudflare account (free tier)
- Alpha Vantage API key (free, optional — for fallback)

### Backend

```bash
cd backend

# Install dependencies
npm install

# Login to Cloudflare
wrangler login

# Create D1 database
wrangler d1 create stockpulse-db
# Copy the database_id into wrangler.toml

# Create KV namespace
wrangler kv:namespace create CACHE
# Copy the id into wrangler.toml

# Initialize database schema
wrangler d1 execute stockpulse-db --file=./schema.sql
wrangler d1 execute stockpulse-db --file=./seed.sql

# Set secrets
wrangler secret put JWT_SECRET
wrangler secret put ALPHA_VANTAGE_API_KEY  # optional

# Run dev server
npm run dev
# API available at http://localhost:8787
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Set environment variable
echo "NEXT_PUBLIC_API_URL=http://localhost:8787" > .env.local

# Run dev server
npm run dev
# App available at http://localhost:3000
```

## Deployment

### Backend → Cloudflare Workers

```bash
cd backend
wrangler deploy
# Worker URL: https://stockpulse-api.<your-subdomain>.workers.dev
```

The cron triggers in `wrangler.toml` will automatically run scheduled jobs.

### Frontend → Vercel

```bash
cd frontend

# Set NEXT_PUBLIC_API_URL to your Worker URL in Vercel dashboard
# Then deploy:
npx vercel
```

## Free Tier Limits

| Service | Free Tier | Notes |
|---------|-----------|-------|
| Cloudflare Workers | 100K req/day | Sufficient for MVP |
| Cloudflare D1 | 5 GB storage, 5M rows read/day | SQLite, generous |
| Cloudflare KV | 100K reads/day, 1K writes/day | Cache layer |
| Vercel | 100 GB bandwidth | Hobby tier |
| Alpha Vantage | 25 req/day (free) | Fallback only |

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/register` | No | Register user |
| POST | `/api/auth/login` | No | Login user |
| GET | `/api/auth/me` | Yes | Get current user |
| GET | `/api/stocks` | No | List stocks (paginated) |
| GET | `/api/stocks/:symbol` | No | Stock detail + quote |
| GET | `/api/stocks/:symbol/chart` | No | Chart data |
| GET | `/api/stocks/search/:query` | No | Search stocks |
| GET | `/api/watchlist` | Yes | User's watchlist |
| POST | `/api/watchlist` | Yes | Add to watchlist |
| DELETE | `/api/watchlist/:symbol` | Yes | Remove from watchlist |
| GET | `/api/alerts` | Yes | User's alerts |
| POST | `/api/alerts` | Yes | Create alert |
| DELETE | `/api/alerts/:id` | Yes | Delete alert |
| GET | `/api/alerts/notifications` | Yes | Get notifications |
| PUT | `/api/alerts/notifications/read` | Yes | Mark all read |

## KV Cache TTLs

| Data | TTL | Key Pattern |
|------|-----|-------------|
| Real-time quotes | 15 min | `quotes:{symbols}` |
| Chart data | 1 hour | `chart:{symbol}:{range}` |
| Fundamentals | 24 hours | `fundamentals:{symbol}` |
| Batch listing quotes | 15 min | `quotes:us` / `quotes:nse` |

## Tech Stack

- **Backend**: Cloudflare Workers, Hono, TypeScript, D1 (SQLite), KV, Web Crypto JWT
- **Frontend**: Next.js 15, React 19, TailwindCSS, shadcn/ui, Zustand, Lucide Icons
- **Data**: Yahoo Finance (primary), Alpha Vantage (fallback)
- **Infra**: $0 — all within free tiers
