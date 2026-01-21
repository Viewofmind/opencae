# CLAUDE.md - AI Assistant Guide for OpenCase

**Last Updated**: January 21, 2026
**Version**: 1.0.0

This document provides comprehensive guidance for AI assistants (like Claude) working with the OpenCase codebase. It explains the architecture, conventions, patterns, and best practices to follow when developing features, fixing bugs, or analyzing the code.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture & Tech Stack](#architecture--tech-stack)
3. [Directory Structure](#directory-structure)
4. [Key Conventions](#key-conventions)
5. [Development Workflows](#development-workflows)
6. [Database Patterns](#database-patterns)
7. [API Structure & Patterns](#api-structure--patterns)
8. [Broker Integration](#broker-integration)
9. [Frontend Patterns](#frontend-patterns)
10. [Common Tasks](#common-tasks)
11. [Security Considerations](#security-considerations)
12. [Testing & Deployment](#testing--deployment)

---

## Project Overview

**OpenCase** is a self-hostable platform for creating, managing, and investing in custom stock baskets with multi-broker support.

### Core Capabilities
- Multi-broker support (Zerodha Kite, Angel One)
- Custom basket creation (up to 100 stocks per basket)
- Live trading with real broker integration
- SIP (Systematic Investment Plan) automation
- Portfolio tracking and rebalancing
- Strategy engine for algorithmic trading
- Marketplace for sharing baskets/strategies

### Key Features
- User authentication with role-based access (user/creator/admin)
- Unified instrument database across brokers
- Real-time LTP (Last Traded Price) fetching
- Holdings synchronization with brokers
- Alert system for price movements and rebalancing
- Server-side rendered UI with Hono JSX
- Scheduled tasks for SIP execution and cleanup

---

## Architecture & Tech Stack

### Edge-First Serverless Architecture

```
┌─────────────────────────────────────────────────┐
│         Cloudflare Pages (Frontend)             │
│              Static Assets + SPA                │
└─────────────────┬───────────────────────────────┘
                  │
┌─────────────────▼───────────────────────────────┐
│      Cloudflare Workers (Backend API)           │
│              Hono Framework                     │
├─────────────────┬───────────────────────────────┤
│  Route Handlers │  Middleware  │  Brokers       │
│  - User Auth    │  - Session   │  - Zerodha     │
│  - Baskets      │  - CORS      │  - AngelOne    │
│  - Investments  │  - Logging   │  - Factory     │
│  - Portfolio    │              │                │
└─────────────────┴───────────────┴────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
┌───────▼────────┐  ┌───────▼────────┐
│  D1 Database   │  │   KV Store     │
│  (SQLite Edge) │  │  (Sessions)    │
└────────────────┘  └────────────────┘
```

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Runtime** | Cloudflare Workers | Edge computing platform |
| **Framework** | Hono 4.x | Lightweight TypeScript web framework |
| **Database** | Cloudflare D1 | SQLite at the edge |
| **Session Store** | Cloudflare KV | Distributed key-value storage |
| **Build Tool** | Vite 6.x | Modern bundler with HMR |
| **Language** | TypeScript 5.x | Type-safe development |
| **Frontend** | Vanilla JS + TailwindCSS | Simple, fast SPA |
| **Charts** | Chart.js | Performance visualization |
| **Deployment** | Cloudflare Pages | Global CDN deployment |

### Design Patterns Used

1. **Factory Pattern** - Broker client creation (`src/brokers/factory.ts`)
2. **Abstract Base Class** - Unified broker interface (`src/brokers/base.ts`)
3. **Middleware Chain** - Request processing pipeline
4. **Repository Pattern** - Data access abstraction (implicit)
5. **Strategy Pattern** - Different broker implementations
6. **Singleton Pattern** - Configuration management

---

## Directory Structure

```
opencae/
├── .claude/                    # Claude Code configuration
├── design/                     # Architecture documentation
│   ├── ARCHITECTURE.md
│   ├── UI-UX-SPEC.md
│   ├── COMPONENTS.md
│   ├── DATABASE.md
│   └── API.md
├── docs/                       # Additional documentation
│   └── COMMON-INDICES.md       # Index symbol mapping
├── migrations/                 # Database migrations (9 files)
│   ├── 0001_initial_schema.sql
│   ├── 0002_master_instruments.sql
│   ├── 0003_unified_symbols.sql
│   ├── 0004_user_auth.sql
│   ├── 0005_investment_broker_link.sql
│   ├── 0006_strategy_tables.sql
│   ├── 0007_user_roles.sql
│   ├── 0008_fix_strategy_owner.sql
│   └── 0009_live_trading_portfolios.sql
├── opencase-strategy-engine/   # Strategy execution module
├── public/static/              # Frontend assets
│   ├── app.js                  # Main SPA (~3000 lines)
│   ├── style.css               # Custom styles
│   └── logo.svg
├── src/                        # Main application source
│   ├── brokers/                # Broker abstraction layer
│   │   ├── base.ts             # Abstract broker interface
│   │   ├── zerodha.ts          # Zerodha Kite implementation
│   │   ├── angelone.ts         # AngelOne implementation
│   │   └── factory.ts          # Broker factory
│   ├── lib/                    # Utility libraries
│   │   ├── kite.ts             # Zerodha API client
│   │   ├── angelone.ts         # AngelOne API client
│   │   ├── utils.ts            # Common utilities
│   │   └── strategy-engine.ts  # Strategy execution
│   ├── routes/                 # API route handlers
│   │   ├── ui/                 # Server-side UI routes
│   │   │   ├── admin-ui.ts
│   │   │   ├── creator-ui.ts
│   │   │   ├── marketplace-ui.ts
│   │   │   └── portfolio-ui.ts
│   │   ├── admin.ts            # Admin operations
│   │   ├── alerts.ts           # Alert management
│   │   ├── auth.ts             # Legacy OAuth
│   │   ├── baskets.ts          # Basket CRUD
│   │   ├── broker-accounts.ts  # Multi-broker management
│   │   ├── creator.ts          # Creator features
│   │   ├── instruments.ts      # Stock search & downloads
│   │   ├── investments.ts      # Investment tracking
│   │   ├── marketplace.ts      # Public marketplace
│   │   ├── portfolio.ts        # Holdings & P&L
│   │   ├── setup.ts            # Platform setup
│   │   ├── sip.ts              # SIP management
│   │   └── user.ts             # User authentication
│   ├── types/                  # TypeScript definitions
│   │   └── index.ts            # All type definitions
│   ├── config.ts               # Configuration management
│   ├── index.tsx               # Main app entry point
│   ├── renderer.tsx            # JSX renderer
│   └── scheduled.ts            # Cron job handlers
├── .dockerignore
├── .gitignore
├── Dockerfile                  # Production container
├── docker-compose.yml          # Docker orchestration
├── ecosystem.config.cjs        # PM2 configuration
├── opencase.config.yaml        # User-friendly config
├── package.json                # Dependencies
├── seed.sql                    # Database seed data
├── tsconfig.json               # TypeScript config
├── vite.config.ts              # Vite build config
└── wrangler.jsonc              # Cloudflare config
```

### Key Files to Understand

| File | Purpose | Lines | Importance |
|------|---------|-------|-----------|
| `src/index.tsx` | Main app, routing, HTML templates | ~800 | ⭐⭐⭐⭐⭐ |
| `src/types/index.ts` | All TypeScript definitions | ~500 | ⭐⭐⭐⭐⭐ |
| `src/brokers/base.ts` | Broker abstraction interface | ~300 | ⭐⭐⭐⭐⭐ |
| `src/lib/utils.ts` | Common utilities | ~400 | ⭐⭐⭐⭐ |
| `public/static/app.js` | Frontend SPA logic | ~3000 | ⭐⭐⭐⭐⭐ |
| `migrations/*.sql` | Database schema | ~2000 | ⭐⭐⭐⭐⭐ |
| `wrangler.jsonc` | Deployment config | ~50 | ⭐⭐⭐⭐ |

---

## Key Conventions

### Naming Conventions

| Element | Convention | Example |
|---------|-----------|----------|
| Files | kebab-case | `broker-accounts.ts` |
| Types/Interfaces | PascalCase | `BrokerAccount`, `UserSession` |
| Functions | camelCase | `getUserSession`, `createBrokerClient` |
| Constants | SCREAMING_SNAKE_CASE | `INDEX_SYMBOL_MAP`, `DEFAULT_TTL` |
| Database columns | snake_case | `user_id`, `broker_type`, `created_at` |
| API endpoints | kebab-case | `/api/broker-accounts`, `/api/sip` |
| Environment vars | SCREAMING_SNAKE_CASE | `ENCRYPTION_KEY`, `DATABASE_ID` |

### Code Style Guidelines

1. **Always use TypeScript** - No plain JavaScript in src/
2. **Explicit return types** for public functions
3. **Use const** over let unless reassignment is needed
4. **Async/await** over promises (no `.then()` chains)
5. **Early returns** for guard clauses
6. **Descriptive variable names** - No single letters except loop indices
7. **JSDoc comments** for complex functions
8. **Error handling** - Always catch and log errors with context

### TypeScript Patterns

```typescript
// ✅ Good - Type-safe with explicit bindings
const router = new Hono<{ Bindings: Bindings; Variables: Variables }>();

router.get('/endpoint', async (c) => {
  const db = c.env.DB;  // Type-safe access
  const session = c.get('session');  // Type-safe variables

  try {
    const result = await db.prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<User>();

    return c.json(successResponse(result));
  } catch (error) {
    console.error('Failed to fetch user:', error);
    return c.json(errorResponse('DB_ERROR', 'Failed to fetch user'), 500);
  }
});

// ❌ Bad - No type safety, poor error handling
router.get('/endpoint', async (c) => {
  const result = await c.env.DB.prepare('SELECT * FROM users').run();
  return c.json({ data: result });
});
```

### API Response Pattern

**ALWAYS use these helper functions from `lib/utils.ts`:**

```typescript
// Success response
export function successResponse<T>(data: T) {
  return {
    success: true,
    data,
    error: null,
    timestamp: new Date().toISOString()
  };
}

// Error response
export function errorResponse(code: string, message: string) {
  return {
    success: false,
    data: null,
    error: { code, message },
    timestamp: new Date().toISOString()
  };
}

// Usage in routes
return c.json(successResponse({ user, baskets }));
return c.json(errorResponse('UNAUTHORIZED', 'Invalid session'), 401);
```

### Common Error Codes

| Code | HTTP Status | Meaning |
|------|-------------|---------|
| `UNAUTHORIZED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource doesn't exist |
| `INVALID_INPUT` | 400 | Validation failed |
| `DB_ERROR` | 500 | Database operation failed |
| `BROKER_ERROR` | 500 | Broker API call failed |
| `ENCRYPTION_ERROR` | 500 | Encryption/decryption failed |
| `CONFIGURATION_ERROR` | 500 | Missing or invalid config |

---

## Development Workflows

### Local Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Apply database migrations
npm run db:migrate:local

# 3. Seed template data (optional)
npm run db:seed

# 4. Start development server
npm run dev  # Vite dev server on port 3000

# Alternative: Use Wrangler for D1/KV simulation
npm run dev:sandbox
```

### Database Operations

```bash
# Apply migrations locally
npm run db:migrate:local

# Apply migrations to production
npm run db:migrate:prod

# Seed template data
npm run db:seed

# Reset local database (destructive!)
npm run db:reset

# Open D1 console
npm run db:console:local
```

### Docker Development

```bash
# Build and run with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Rebuild after changes
docker-compose up --build

# Stop containers
docker-compose down
```

### Adding a New Migration

1. Create file: `migrations/000X_description.sql`
2. Use idempotent SQL (IF NOT EXISTS, OR IGNORE)
3. Test locally: `npm run db:migrate:local`
4. Verify schema with D1 console
5. Apply to production: `npm run db:migrate:prod`

**Migration Template:**

```sql
-- migrations/0010_add_feature.sql

-- Create table
CREATE TABLE IF NOT EXISTS new_table (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_new_table_user_id ON new_table(user_id);

-- Insert default data (if needed)
INSERT OR IGNORE INTO config (key, value) VALUES ('feature_enabled', 'true');
```

### Adding a New Route

1. Create route handler in `src/routes/`
2. Define types in `src/types/index.ts`
3. Register route in `src/index.tsx`
4. Add middleware if needed
5. Update frontend in `public/static/app.js`

**Route Template:**

```typescript
// src/routes/feature.ts
import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { successResponse, errorResponse, getUserSession } from '../lib/utils';

const router = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Middleware - authenticate all routes
router.use('*', async (c, next) => {
  const session = await getUserSession(c);
  if (!session) {
    return c.json(errorResponse('UNAUTHORIZED', 'Please log in'), 401);
  }
  c.set('session', session);
  await next();
});

// GET endpoint
router.get('/', async (c) => {
  const session = c.get('session');

  try {
    const items = await c.env.DB.prepare(
      'SELECT * FROM items WHERE user_id = ?'
    ).bind(session.user_id).all();

    return c.json(successResponse(items.results));
  } catch (error) {
    console.error('Failed to fetch items:', error);
    return c.json(errorResponse('DB_ERROR', 'Failed to fetch items'), 500);
  }
});

// POST endpoint
router.post('/', async (c) => {
  const session = c.get('session');
  const body = await c.req.json();

  // Validate input
  if (!body.name || typeof body.name !== 'string') {
    return c.json(errorResponse('INVALID_INPUT', 'Name is required'), 400);
  }

  try {
    const result = await c.env.DB.prepare(
      'INSERT INTO items (user_id, name) VALUES (?, ?)'
    ).bind(session.user_id, body.name).run();

    return c.json(successResponse({ id: result.meta.last_row_id }));
  } catch (error) {
    console.error('Failed to create item:', error);
    return c.json(errorResponse('DB_ERROR', 'Failed to create item'), 500);
  }
});

export default router;
```

---

## Database Patterns

### Schema Overview

**Total Tables**: 30+ tables across 9 migrations

**Core Tables:**
- `users` - User authentication (id, email, password_hash, role)
- `broker_accounts` - Multi-broker credentials (encrypted)
- `baskets` - Stock basket definitions
- `basket_stocks` - Stocks in baskets with weights
- `investments` - User investments in baskets
- `investment_holdings` - Individual stock holdings

**Instrument Management:**
- `master_instruments` - Unified symbol database with broker tokens
- `price_history` - Historical price data
- `basket_nav_history` - Basket NAV tracking

**Automation:**
- `sips` - SIP configurations (frequency, amount, next_execution)
- `sip_executions` - Execution history
- `alerts` - Alert configurations

**Strategy Engine:**
- `strategies` - Strategy definitions
- `strategy_signals` - Buy/sell signals
- `live_portfolios` - Live trading portfolios
- `live_holdings` - Live strategy positions

### Database Access Patterns

**Prepared Statements (ALWAYS use these):**

```typescript
// ✅ Good - Parameterized query
const user = await c.env.DB.prepare(
  'SELECT * FROM users WHERE email = ?'
).bind(email).first<User>();

// ❌ Bad - SQL injection vulnerability
const user = await c.env.DB.prepare(
  `SELECT * FROM users WHERE email = '${email}'`
).first();
```

**Transactions (for multi-step operations):**

```typescript
// Use batch for atomic operations
const results = await c.env.DB.batch([
  c.env.DB.prepare('INSERT INTO baskets ...').bind(...),
  c.env.DB.prepare('INSERT INTO basket_stocks ...').bind(...),
  c.env.DB.prepare('UPDATE users SET ...').bind(...)
]);
```

**Common Queries:**

```typescript
// Get single row
.first<Type>()

// Get all rows
.all<Type>()  // Returns { results: Type[], meta: ... }

// Run without returning data
.run()  // Returns { meta: { changes, last_row_id } }

// Raw SQL (admin only)
.raw<Type[]>()  // Returns array of arrays
```

### Encryption Pattern for Sensitive Data

```typescript
import { encrypt, decrypt } from './lib/utils';

// Encrypting before saving
const apiKeyEncrypted = await encrypt(apiKey, c.env.ENCRYPTION_KEY);
await c.env.DB.prepare(
  'INSERT INTO broker_accounts (api_key_encrypted) VALUES (?)'
).bind(apiKeyEncrypted).run();

// Decrypting after loading
const account = await c.env.DB.prepare(
  'SELECT * FROM broker_accounts WHERE id = ?'
).bind(accountId).first<BrokerAccount>();

const apiKey = await decrypt(account.api_key_encrypted, c.env.ENCRYPTION_KEY);
```

**Encrypted Fields (all use AES-GCM):**
- `broker_accounts.api_key_encrypted`
- `broker_accounts.api_secret_encrypted`
- `broker_accounts.access_token_encrypted`
- `broker_accounts.client_code_encrypted`
- `broker_accounts.password_encrypted`
- `broker_accounts.totp_secret_encrypted`

---

## API Structure & Patterns

### Routing Architecture

```typescript
// src/index.tsx - Main app setup
const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Middleware
app.use('*', logger());

// API routes with CORS
app.route('/api/user', userRoutes);
app.route('/api/broker-accounts', brokerAccountsRoutes);
app.route('/api/baskets', basketsRoutes);
app.route('/api/investments', investmentsRoutes);
app.route('/api/portfolio', portfolioRoutes);
app.route('/api/instruments', instrumentsRoutes);
app.route('/api/sip', sipRoutes);
app.route('/api/alerts', alertsRoutes);
app.route('/api/setup', setupRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/creator', creatorRoutes);
app.route('/api/marketplace', marketplaceRoutes);

// UI routes (server-side rendered)
app.route('/admin', adminUIRoutes);
app.route('/creator', creatorUIRoutes);
app.route('/marketplace', marketplaceUIRoutes);
app.route('/portfolio', portfolioUIRoutes);

// Static files
app.get('/static/*', serveStatic({ root: './' }));

// HTML pages
app.get('/', (c) => c.html(indexPage()));
app.get('/dashboard', (c) => c.html(dashboardPage()));
// ... etc
```

### Session Management

**Session Storage:** Cloudflare KV with pattern `user:{sessionId}`

```typescript
// Create session
const sessionId = generateSessionId();  // crypto.randomUUID()
const sessionData: SessionData = {
  user_id: user.id,
  email: user.email,
  name: user.name,
  is_admin: user.is_admin,
  role: user.role,
  expires_at: Date.now() + (60 * 24 * 60 * 60 * 1000)  // 60 days
};
await c.env.KV.put(`user:${sessionId}`, JSON.stringify(sessionData), {
  expirationTtl: 60 * 24 * 60 * 60  // 60 days in seconds
});

// Get session
export async function getUserSession(c: Context): Promise<SessionData | null> {
  const sessionId = c.req.header('X-Session-ID');
  if (!sessionId) return null;

  const sessionJson = await c.env.KV.get(`user:${sessionId}`);
  if (!sessionJson) return null;

  const session = JSON.parse(sessionJson) as SessionData;

  // Check expiration
  if (session.expires_at < Date.now()) {
    await c.env.KV.delete(`user:${sessionId}`);
    return null;
  }

  return session;
}

// Delete session
await c.env.KV.delete(`user:${sessionId}`);
```

### Authentication Middleware

```typescript
// src/routes/baskets.ts
router.use('*', async (c, next) => {
  const session = await getUserSession(c);
  if (!session) {
    return c.json(errorResponse('UNAUTHORIZED', 'Please log in'), 401);
  }
  c.set('session', session);
  await next();
});
```

### Active Broker Pattern

Users can have multiple broker accounts but only one active at a time:

```typescript
// Get active broker from header or database
const activeBrokerIdHeader = c.req.header('X-Active-Broker-ID');
let activeBrokerId: number | null = null;

if (activeBrokerIdHeader) {
  activeBrokerId = parseInt(activeBrokerIdHeader);
} else {
  // Fallback to database
  const broker = await c.env.DB.prepare(
    'SELECT id FROM broker_accounts WHERE user_id = ? AND is_active = 1'
  ).bind(session.user_id).first<{ id: number }>();
  activeBrokerId = broker?.id ?? null;
}

if (!activeBrokerId) {
  return c.json(errorResponse('NO_BROKER', 'No active broker account'), 400);
}
```

### CORS Configuration

```typescript
// src/index.tsx
import { cors } from 'hono/cors';

// API routes need CORS for SPA
app.use('/api/*', cors({
  origin: '*',  // Configure appropriately for production
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'X-Session-ID', 'X-Active-Broker-ID'],
  exposeHeaders: ['X-Session-ID'],
  maxAge: 86400
}));
```

### Health Check Endpoint

```typescript
app.get('/api/health', (c) => {
  return c.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});
```

---

## Broker Integration

### Broker Abstraction Layer

**Purpose:** Provide unified interface for multiple brokers (Zerodha, AngelOne, future brokers)

**Architecture:**

```
┌──────────────────────────────────────┐
│     Route Handler (baskets.ts)       │
│  (Business logic, validation)        │
└──────────────┬───────────────────────┘
               │
┌──────────────▼───────────────────────┐
│     Broker Factory (factory.ts)      │
│  createBrokerClient(type, creds)     │
└──────────────┬───────────────────────┘
               │
       ┌───────┴────────┐
       │                │
┌──────▼──────┐  ┌──────▼──────┐
│   Zerodha   │  │  AngelOne   │
│  Broker     │  │  Broker     │
└─────────────┘  └─────────────┘
       │                │
       └───────┬────────┘
               │
┌──────────────▼───────────────────────┐
│     BaseBroker (base.ts)             │
│  (Abstract methods, common utils)    │
└──────────────────────────────────────┘
```

### BaseBroker Interface

```typescript
// src/brokers/base.ts
export abstract class BaseBroker {
  // Authentication
  abstract connect(): Promise<{ success: boolean; accessToken?: string }>;
  abstract isConnected(): boolean;
  abstract refreshToken(): Promise<void>;

  // Market data
  abstract getLTP(symbols: string[]): Promise<Record<string, number>>;
  abstract getQuote(symbol: string): Promise<Quote>;

  // Orders
  abstract placeOrder(order: OrderParams): Promise<OrderResponse>;
  abstract modifyOrder(orderId: string, params: Partial<OrderParams>): Promise<void>;
  abstract cancelOrder(orderId: string): Promise<void>;
  abstract getOrders(): Promise<Order[]>;

  // Holdings
  abstract getHoldings(): Promise<Holding[]>;
  abstract getPositions(): Promise<Position[]>;

  // Instruments
  abstract downloadInstruments(): Promise<Instrument[]>;
  abstract searchInstruments(query: string): Promise<Instrument[]>;

  // Common utilities (implemented in base)
  calculateOrderQuantities(amount: number, stocks: BasketStock[]): OrderQuantity[];
  validateWeights(stocks: BasketStock[]): boolean;
}
```

### Using the Broker Factory

```typescript
import { createBrokerClient } from '../brokers/factory';
import { decrypt } from '../lib/utils';

// 1. Get broker account from database
const account = await c.env.DB.prepare(
  'SELECT * FROM broker_accounts WHERE id = ? AND user_id = ?'
).bind(activeBrokerId, session.user_id).first<BrokerAccount>();

if (!account) {
  return c.json(errorResponse('BROKER_NOT_FOUND', 'Broker account not found'), 404);
}

// 2. Decrypt credentials
const encryptionKey = c.env.ENCRYPTION_KEY;
const credentials = {
  apiKey: await decrypt(account.api_key_encrypted, encryptionKey),
  apiSecret: await decrypt(account.api_secret_encrypted, encryptionKey),
  accessToken: account.access_token_encrypted
    ? await decrypt(account.access_token_encrypted, encryptionKey)
    : undefined,
  clientCode: account.client_code_encrypted
    ? await decrypt(account.client_code_encrypted, encryptionKey)
    : undefined,
  password: account.password_encrypted
    ? await decrypt(account.password_encrypted, encryptionKey)
    : undefined,
  totpSecret: account.totp_secret_encrypted
    ? await decrypt(account.totp_secret_encrypted, encryptionKey)
    : undefined
};

// 3. Create broker client
const broker = createBrokerClient(account.broker_type, credentials);

// 4. Use broker methods
try {
  const holdings = await broker.getHoldings();
  const ltp = await broker.getLTP(['NSE:TCS', 'NSE:INFY']);
  const order = await broker.placeOrder({
    exchange: 'NSE',
    symbol: 'TCS',
    quantity: 10,
    price: 3500,
    orderType: 'LIMIT',
    side: 'BUY',
    product: 'CNC'
  });
} catch (error) {
  console.error('Broker operation failed:', error);
  return c.json(errorResponse('BROKER_ERROR', error.message), 500);
}
```

### Unified Symbol Format

OpenCase uses a unified symbol format across brokers:

**Format:** `{exchange}:{symbol}`

**Examples:**
- Equity: `NSE:RELIANCE`, `BSE:SBIN`
- Indices: `NSE_INDEX:NIFTY`, `BSE_INDEX:SENSEX`
- Futures: `NFO:NIFTY24JANFUT`, `NFO:BANKNIFTY24FEBFUT`

**Broker-Specific Conversions:**

```typescript
// master_instruments table structure
interface MasterInstrument {
  symbol: string;              // Unified: "RELIANCE"
  exchange: string;            // "NSE", "BSE", "NSE_INDEX", etc.

  // Zerodha-specific
  zerodha_token: number;
  zerodha_trading_symbol: string;  // "RELIANCE", "NIFTY 50"
  zerodha_instrument_type: string; // "EQ", "INDEX"
  zerodha_exchange: string;        // "NSE", "NSE"

  // AngelOne-specific
  angelone_token: string;
  angelone_trading_symbol: string; // "RELIANCE-EQ", "NIFTY"
  angelone_symbol_name: string;    // "RELIANCE", "Nifty 50"
  angelone_exchange: string;       // "NSE", "NSE"

  // Common metadata
  name: string;
  lot_size: number;
  tick_size: number;
  instrument_type: string;
}
```

**Symbol Lookup:**

```typescript
// Get broker-specific symbol
const instrument = await c.env.DB.prepare(
  'SELECT * FROM master_instruments WHERE symbol = ? AND exchange = ?'
).bind('RELIANCE', 'NSE').first<MasterInstrument>();

if (account.broker_type === 'zerodha') {
  const tradingSymbol = instrument.zerodha_trading_symbol;
  const token = instrument.zerodha_token;
} else if (account.broker_type === 'angelone') {
  const tradingSymbol = instrument.angelone_trading_symbol;
  const token = instrument.angelone_token;
}
```

### Zerodha Integration

**Authentication Flow (OAuth 2.0):**

1. Redirect user to Kite login URL
2. User authorizes app on Zerodha
3. Callback with `request_token`
4. Exchange `request_token` for `access_token` using checksum
5. Store encrypted `access_token` in database

```typescript
// Generate login URL
const loginUrl = `https://kite.zerodha.com/connect/login?api_key=${apiKey}&v=3`;

// Callback handler
const requestToken = c.req.query('request_token');
const checksum = crypto.createHash('sha256')
  .update(apiKey + requestToken + apiSecret)
  .digest('hex');

const response = await fetch('https://api.kite.trade/session/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    api_key: apiKey,
    request_token: requestToken,
    checksum: checksum
  })
});

const data = await response.json();
const accessToken = data.data.access_token;

// Store encrypted
await c.env.DB.prepare(
  'UPDATE broker_accounts SET access_token_encrypted = ?, is_connected = 1 WHERE id = ?'
).bind(await encrypt(accessToken, c.env.ENCRYPTION_KEY), accountId).run();
```

**API Calls:**

```typescript
const headers = {
  'X-Kite-Version': '3',
  'Authorization': `token ${apiKey}:${accessToken}`
};

// Get holdings
const holdings = await fetch('https://api.kite.trade/portfolio/holdings', {
  headers
});

// Place order
const order = await fetch('https://api.kite.trade/orders/regular', {
  method: 'POST',
  headers,
  body: JSON.stringify({
    tradingsymbol: 'RELIANCE',
    exchange: 'NSE',
    quantity: 10,
    price: 2500,
    order_type: 'LIMIT',
    transaction_type: 'BUY',
    product: 'CNC'
  })
});
```

### AngelOne Integration

**Authentication Flow (TOTP-based):**

1. User provides client code, password, TOTP secret
2. Generate current TOTP code
3. Call login API with credentials + TOTP
4. Receive JWT token
5. Store encrypted JWT in database

```typescript
import { TOTP } from 'otpauth';

// Generate TOTP code
const totp = new TOTP({ secret: totpSecret });
const totpCode = totp.generate();

// Login
const response = await fetch('https://apiconnect.angelbroking.com/rest/auth/angelbroking/user/v1/loginByPassword', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-ClientLocalIP': '127.0.0.1',
    'X-ClientPublicIP': '127.0.0.1',
    'X-MACAddress': '00:00:00:00:00:00',
    'X-PrivateKey': apiKey
  },
  body: JSON.stringify({
    clientcode: clientCode,
    password: password,
    totp: totpCode
  })
});

const data = await response.json();
const jwtToken = data.data.jwtToken;

// Store encrypted
await c.env.DB.prepare(
  'UPDATE broker_accounts SET access_token_encrypted = ?, is_connected = 1 WHERE id = ?'
).bind(await encrypt(jwtToken, c.env.ENCRYPTION_KEY), accountId).run();
```

**API Calls:**

```typescript
const headers = {
  'Authorization': `Bearer ${jwtToken}`,
  'X-PrivateKey': apiKey,
  'X-ClientLocalIP': '127.0.0.1',
  'X-ClientPublicIP': '127.0.0.1',
  'X-MACAddress': '00:00:00:00:00:00',
  'Content-Type': 'application/json'
};

// Get holdings
const holdings = await fetch('https://apiconnect.angelbroking.com/rest/secure/angelbroking/portfolio/v1/getHolding', {
  headers
});

// Place order
const order = await fetch('https://apiconnect.angelbroking.com/rest/secure/angelbroking/order/v1/placeOrder', {
  method: 'POST',
  headers,
  body: JSON.stringify({
    variety: 'NORMAL',
    tradingsymbol: 'RELIANCE-EQ',
    symboltoken: '2885',
    transactiontype: 'BUY',
    exchange: 'NSE',
    ordertype: 'LIMIT',
    producttype: 'DELIVERY',
    duration: 'DAY',
    price: '2500',
    squareoff: '0',
    stoploss: '0',
    quantity: '10'
  })
});
```

### Downloading Master Instruments

**Zerodha:**

```typescript
// Download CSV from Kite
const response = await fetch('https://api.kite.trade/instruments');
const csv = await response.text();

// Parse CSV and insert into master_instruments
const lines = csv.split('\n');
for (const line of lines.slice(1)) {  // Skip header
  const [token, exchange, tradingSymbol, name, ...rest] = line.split(',');

  await c.env.DB.prepare(`
    INSERT OR REPLACE INTO master_instruments
    (symbol, exchange, zerodha_token, zerodha_trading_symbol, name, ...)
    VALUES (?, ?, ?, ?, ?, ...)
  `).bind(...).run();
}
```

**AngelOne:**

```typescript
// Download JSON from Angel One
const response = await fetch('https://margincalculator.angelbroking.com/OpenAPI_File/files/OpenAPIScripMaster.json');
const instruments = await response.json();

// Insert into master_instruments
for (const inst of instruments) {
  await c.env.DB.prepare(`
    INSERT OR REPLACE INTO master_instruments
    (symbol, exchange, angelone_token, angelone_trading_symbol, name, ...)
    VALUES (?, ?, ?, ?, ?, ...)
  `).bind(...).run();
}
```

---

## Frontend Patterns

### SPA Architecture

**File:** `public/static/app.js` (~3000 lines)

**Pattern:** Vanilla JavaScript with centralized state management

```javascript
// State object
const state = {
  sessionId: localStorage.getItem('sessionId') || null,
  user: null,
  brokerAccounts: [],
  activeBrokerAccount: null,
  baskets: [],
  investments: [],
  currentView: 'dashboard',
  isLoading: false,
  error: null
};

// API client
const api = {
  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (state.sessionId) {
      headers['X-Session-ID'] = state.sessionId;
    }

    if (state.activeBrokerAccount) {
      headers['X-Active-Broker-ID'] = state.activeBrokerAccount.id;
    }

    const response = await fetch(`/api${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json();

    if (!data.success) {
      if (data.error?.code === 'UNAUTHORIZED') {
        // Redirect to login
        navigate('login');
      }
      throw new Error(data.error?.message || 'Request failed');
    }

    return data.data;
  },

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  put(endpoint, body) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
};
```

### View Rendering Pattern

```javascript
// View registry
const views = {
  dashboard: renderDashboard,
  baskets: renderBaskets,
  portfolio: renderPortfolio,
  accounts: renderAccounts,
  // ... more views
};

// Navigation
function navigate(view, params = {}) {
  state.currentView = view;
  state.viewParams = params;

  // Render view
  const viewFn = views[view];
  if (viewFn) {
    document.getElementById('app-content').innerHTML = viewFn(params);

    // Initialize view (attach event listeners, load data)
    const initFn = viewInits[view];
    if (initFn) {
      initFn(params);
    }
  } else {
    console.error(`View not found: ${view}`);
  }
}

// View template
function renderDashboard() {
  return `
    <div class="container mx-auto p-6">
      <h1 class="text-3xl font-bold mb-6">Dashboard</h1>

      <div id="stats-container" class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <!-- Stats cards -->
      </div>

      <div id="baskets-container">
        <!-- Baskets list -->
      </div>
    </div>
  `;
}

// View initialization
const viewInits = {
  async dashboard() {
    try {
      state.isLoading = true;

      // Load data
      const [user, baskets, investments] = await Promise.all([
        api.get('/user/profile'),
        api.get('/baskets'),
        api.get('/investments')
      ]);

      // Update state
      state.user = user;
      state.baskets = baskets;
      state.investments = investments;

      // Render stats
      renderStats();
      renderBasketsList();

    } catch (error) {
      console.error('Failed to load dashboard:', error);
      showError(error.message);
    } finally {
      state.isLoading = false;
    }
  }
};
```

### Event Handling Pattern

```javascript
// Attach event listeners after rendering
function attachBasketsListeners() {
  // Create basket button
  document.getElementById('create-basket-btn')?.addEventListener('click', () => {
    showCreateBasketModal();
  });

  // Basket cards - event delegation
  document.getElementById('baskets-container')?.addEventListener('click', (e) => {
    const basketCard = e.target.closest('[data-basket-id]');
    if (!basketCard) return;

    const basketId = basketCard.dataset.basketId;

    if (e.target.matches('.buy-btn')) {
      showBuyBasketModal(basketId);
    } else if (e.target.matches('.edit-btn')) {
      showEditBasketModal(basketId);
    } else if (e.target.matches('.delete-btn')) {
      confirmDeleteBasket(basketId);
    } else {
      navigate('basket-detail', { id: basketId });
    }
  });
}
```

### Modal Pattern

```javascript
// Show modal
function showModal(title, content, actions = []) {
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalActions = document.getElementById('modal-actions');

  modalTitle.textContent = title;
  modalBody.innerHTML = content;
  modalActions.innerHTML = actions.map(action => `
    <button
      class="${action.class || 'btn-primary'}"
      data-action="${action.action}"
    >
      ${action.label}
    </button>
  `).join('');

  modal.classList.remove('hidden');

  // Attach action listeners
  modalActions.addEventListener('click', async (e) => {
    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;

    const actionName = actionBtn.dataset.action;
    const handler = action.handlers[actionName];
    if (handler) {
      await handler();
    }
  });
}

// Hide modal
function hideModal() {
  document.getElementById('modal').classList.add('hidden');
}

// Example usage
function showCreateBasketModal() {
  showModal(
    'Create New Basket',
    `
      <form id="create-basket-form">
        <div class="mb-4">
          <label class="block mb-2">Basket Name</label>
          <input type="text" name="name" class="input" required>
        </div>
        <!-- More fields -->
      </form>
    `,
    [
      { label: 'Cancel', action: 'cancel', class: 'btn-secondary' },
      { label: 'Create', action: 'create', class: 'btn-primary' }
    ]
  );

  // Handle actions
  document.querySelector('[data-action="cancel"]').onclick = hideModal;
  document.querySelector('[data-action="create"]').onclick = async () => {
    const form = document.getElementById('create-basket-form');
    const formData = new FormData(form);
    const basket = Object.fromEntries(formData);

    try {
      await api.post('/baskets', basket);
      hideModal();
      navigate('baskets');
      showSuccess('Basket created successfully');
    } catch (error) {
      showError(error.message);
    }
  };
}
```

### Chart.js Integration

```javascript
// Portfolio performance chart
function renderPerformanceChart(data) {
  const ctx = document.getElementById('performance-chart').getContext('2d');

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(d => d.date),
      datasets: [{
        label: 'Portfolio Value',
        data: data.map(d => d.value),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          display: true,
          position: 'top'
        },
        tooltip: {
          mode: 'index',
          intersect: false
        }
      },
      scales: {
        y: {
          beginAtZero: false,
          ticks: {
            callback: (value) => formatCurrency(value)
          }
        }
      }
    }
  });
}
```

---

## Common Tasks

### Task 1: Adding a New Broker

1. **Create broker implementation:**

```typescript
// src/brokers/newbroker.ts
import { BaseBroker } from './base';
import type { BrokerCredentials, OrderParams, Holding } from '../types';

export class NewBroker extends BaseBroker {
  private apiKey: string;
  private accessToken: string;

  constructor(credentials: BrokerCredentials) {
    super();
    this.apiKey = credentials.apiKey;
    this.accessToken = credentials.accessToken || '';
  }

  async connect(): Promise<{ success: boolean; accessToken?: string }> {
    // Implement authentication
  }

  isConnected(): boolean {
    return !!this.accessToken;
  }

  async getLTP(symbols: string[]): Promise<Record<string, number>> {
    // Implement LTP fetching
  }

  async placeOrder(order: OrderParams): Promise<OrderResponse> {
    // Implement order placement
  }

  async getHoldings(): Promise<Holding[]> {
    // Implement holdings fetch
  }

  // ... implement other methods
}
```

2. **Update factory:**

```typescript
// src/brokers/factory.ts
import { NewBroker } from './newbroker';

export function createBrokerClient(
  type: BrokerType,
  credentials: BrokerCredentials
): BaseBroker {
  switch (type) {
    case 'zerodha':
      return new ZerodhaBroker(credentials);
    case 'angelone':
      return new AngelOneBroker(credentials);
    case 'newbroker':
      return new NewBroker(credentials);
    default:
      throw new Error(`Unknown broker type: ${type}`);
  }
}
```

3. **Update types:**

```typescript
// src/types/index.ts
export type BrokerType = 'zerodha' | 'angelone' | 'newbroker';
```

4. **Add database migration:**

```sql
-- migrations/00XX_add_newbroker_to_instruments.sql
ALTER TABLE master_instruments ADD COLUMN newbroker_token TEXT;
ALTER TABLE master_instruments ADD COLUMN newbroker_trading_symbol TEXT;
```

### Task 2: Adding Authentication to a Route

```typescript
// Before - no auth
router.get('/public-data', async (c) => {
  const data = await c.env.DB.prepare('SELECT * FROM public_data').all();
  return c.json(successResponse(data.results));
});

// After - with auth
router.use('*', async (c, next) => {
  const session = await getUserSession(c);
  if (!session) {
    return c.json(errorResponse('UNAUTHORIZED', 'Please log in'), 401);
  }
  c.set('session', session);
  await next();
});

router.get('/protected-data', async (c) => {
  const session = c.get('session');
  const data = await c.env.DB.prepare(
    'SELECT * FROM user_data WHERE user_id = ?'
  ).bind(session.user_id).all();
  return c.json(successResponse(data.results));
});
```

### Task 3: Adding a Scheduled Task

```typescript
// src/scheduled.ts
export async function handleScheduled(
  event: ScheduledEvent,
  env: Bindings,
  ctx: ExecutionContext
): Promise<void> {
  console.log('Cron job triggered:', event.cron);

  try {
    // Example: Execute pending SIPs
    const pendingSIPs = await env.DB.prepare(`
      SELECT * FROM sips
      WHERE status = 'active'
      AND next_execution_date <= date('now')
    `).all();

    for (const sip of pendingSIPs.results) {
      // Execute SIP
      await executeSIP(sip, env);

      // Update next execution date
      await env.DB.prepare(`
        UPDATE sips
        SET next_execution_date = date(next_execution_date, '+1 month')
        WHERE id = ?
      `).bind(sip.id).run();
    }

    console.log(`Executed ${pendingSIPs.results.length} SIPs`);
  } catch (error) {
    console.error('Scheduled task failed:', error);
  }
}
```

**Configure in wrangler.jsonc:**

```jsonc
{
  "triggers": {
    "crons": ["0 3 * * *"]  // Daily at 3:00 AM UTC
  }
}
```

### Task 4: Adding Role-Based Access Control

```typescript
// Middleware for admin-only routes
router.use('*', async (c, next) => {
  const session = await getUserSession(c);
  if (!session) {
    return c.json(errorResponse('UNAUTHORIZED', 'Please log in'), 401);
  }

  if (session.role !== 'admin') {
    return c.json(errorResponse('FORBIDDEN', 'Admin access required'), 403);
  }

  c.set('session', session);
  await next();
});

// Middleware for creator or admin routes
router.use('*', async (c, next) => {
  const session = await getUserSession(c);
  if (!session) {
    return c.json(errorResponse('UNAUTHORIZED', 'Please log in'), 401);
  }

  if (session.role !== 'creator' && session.role !== 'admin') {
    return c.json(errorResponse('FORBIDDEN', 'Creator access required'), 403);
  }

  c.set('session', session);
  await next();
});
```

### Task 5: Implementing a New Investment Strategy

```typescript
// src/routes/creator.ts - Create strategy
router.post('/strategies', async (c) => {
  const session = c.get('session');
  const body = await c.req.json();

  // Validate strategy parameters
  if (!body.name || !body.entry_rules || !body.exit_rules) {
    return c.json(errorResponse('INVALID_INPUT', 'Missing required fields'), 400);
  }

  try {
    const result = await c.env.DB.prepare(`
      INSERT INTO strategies
      (user_id, name, description, entry_rules, exit_rules, risk_per_trade, max_positions, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      session.user_id,
      body.name,
      body.description || '',
      JSON.stringify(body.entry_rules),
      JSON.stringify(body.exit_rules),
      body.risk_per_trade || 2.0,
      body.max_positions || 5,
      0  // Inactive by default
    ).run();

    return c.json(successResponse({ id: result.meta.last_row_id }));
  } catch (error) {
    console.error('Failed to create strategy:', error);
    return c.json(errorResponse('DB_ERROR', 'Failed to create strategy'), 500);
  }
});

// Generate signals based on strategy rules
async function generateSignals(strategy: Strategy, env: Bindings): Promise<Signal[]> {
  const signals: Signal[] = [];

  // Parse entry rules
  const entryRules = JSON.parse(strategy.entry_rules);

  // Scan instruments for entry conditions
  const instruments = await env.DB.prepare(
    'SELECT * FROM master_instruments WHERE exchange = ?'
  ).bind('NSE').all();

  for (const instrument of instruments.results) {
    // Check if entry conditions are met
    const meetsEntry = await checkEntryConditions(instrument, entryRules, env);

    if (meetsEntry) {
      signals.push({
        strategy_id: strategy.id,
        symbol: instrument.symbol,
        exchange: instrument.exchange,
        signal_type: 'BUY',
        price: await getLTP(instrument),
        quantity: calculatePosition(strategy.risk_per_trade, instrument),
        timestamp: new Date().toISOString()
      });
    }
  }

  return signals;
}
```

---

## Security Considerations

### 1. Credential Encryption

**ALWAYS encrypt sensitive data before storing:**

```typescript
// ✅ Correct
const apiKeyEncrypted = await encrypt(apiKey, c.env.ENCRYPTION_KEY);
await c.env.DB.prepare(
  'INSERT INTO broker_accounts (api_key_encrypted) VALUES (?)'
).bind(apiKeyEncrypted).run();

// ❌ Wrong - storing plaintext
await c.env.DB.prepare(
  'INSERT INTO broker_accounts (api_key) VALUES (?)'
).bind(apiKey).run();
```

### 2. SQL Injection Prevention

**ALWAYS use parameterized queries:**

```typescript
// ✅ Correct
const user = await c.env.DB.prepare(
  'SELECT * FROM users WHERE email = ?'
).bind(email).first();

// ❌ Wrong - SQL injection vulnerability
const user = await c.env.DB.prepare(
  `SELECT * FROM users WHERE email = '${email}'`
).first();
```

### 3. Session Validation

**Check session expiration:**

```typescript
export async function getUserSession(c: Context): Promise<SessionData | null> {
  const sessionId = c.req.header('X-Session-ID');
  if (!sessionId) return null;

  const sessionJson = await c.env.KV.get(`user:${sessionId}`);
  if (!sessionJson) return null;

  const session = JSON.parse(sessionJson);

  // ✅ Check expiration
  if (session.expires_at < Date.now()) {
    await c.env.KV.delete(`user:${sessionId}`);
    return null;
  }

  return session;
}
```

### 4. Password Hashing

**Use bcrypt with sufficient rounds:**

```typescript
import bcrypt from 'bcryptjs';

// Hash password on signup
const passwordHash = await bcrypt.hash(password, 12);  // 12 rounds minimum

// Verify password on login
const isValid = await bcrypt.compare(password, user.password_hash);
```

### 5. CORS Configuration

**Restrict origins in production:**

```typescript
// Development
app.use('/api/*', cors({ origin: '*' }));

// Production
app.use('/api/*', cors({
  origin: ['https://yourdomain.com', 'https://www.yourdomain.com'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Content-Type', 'X-Session-ID', 'X-Active-Broker-ID']
}));
```

### 6. Input Validation

**Validate and sanitize all user input:**

```typescript
router.post('/baskets', async (c) => {
  const body = await c.req.json();

  // ✅ Validate required fields
  if (!body.name || typeof body.name !== 'string') {
    return c.json(errorResponse('INVALID_INPUT', 'Name is required'), 400);
  }

  // ✅ Sanitize input
  const name = body.name.trim().slice(0, 100);  // Limit length

  // ✅ Validate numeric values
  if (body.stocks && !Array.isArray(body.stocks)) {
    return c.json(errorResponse('INVALID_INPUT', 'Stocks must be an array'), 400);
  }

  // ✅ Validate weights sum to 100
  const totalWeight = body.stocks.reduce((sum, s) => sum + s.weight, 0);
  if (Math.abs(totalWeight - 100) > 0.01) {
    return c.json(errorResponse('INVALID_INPUT', 'Weights must sum to 100%'), 400);
  }

  // Proceed with validated data
});
```

### 7. Rate Limiting (for production)

```typescript
// Implement rate limiting middleware
const rateLimiter = new Map<string, { count: number; resetAt: number }>();

async function rateLimitMiddleware(c: Context, next: Next) {
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  const now = Date.now();

  let limit = rateLimiter.get(ip);
  if (!limit || limit.resetAt < now) {
    limit = { count: 0, resetAt: now + 60000 };  // 1 minute window
    rateLimiter.set(ip, limit);
  }

  if (limit.count > 100) {  // 100 requests per minute
    return c.json(errorResponse('RATE_LIMIT', 'Too many requests'), 429);
  }

  limit.count++;
  await next();
}

app.use('/api/*', rateLimitMiddleware);
```

---

## Testing & Deployment

### Local Testing

```bash
# Start development server
npm run dev

# Test API endpoints
curl -X POST http://localhost:3000/api/user/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","password":"password123"}'

# Test with session
curl -X GET http://localhost:3000/api/baskets \
  -H "X-Session-ID: your-session-id"
```

### Database Testing

```bash
# Check database schema
npm run db:console:local
> .schema users
> .tables
> SELECT * FROM users;

# Test migration
npm run db:migrate:local

# Reset and re-seed
npm run db:reset
npm run db:seed
```

### Production Deployment

```bash
# 1. Create D1 database (first time only)
npx wrangler d1 create opencase-db

# 2. Update wrangler.jsonc with database_id

# 3. Apply migrations to production
npm run db:migrate:prod

# 4. Set secrets
npx wrangler pages secret put ENCRYPTION_KEY --project-name opencase
# Enter a secure 32-character key

# 5. Build and deploy
npm run build
npm run deploy:prod

# 6. Verify deployment
curl https://your-domain.pages.dev/api/health
```

### Docker Deployment

```bash
# Build production image
docker build -t opencase:latest .

# Run container
docker run -d \
  -p 3000:3000 \
  -v opencase-data:/app/.wrangler/state/v3/d1 \
  -e ENCRYPTION_KEY=your-secure-key-here-32chars!! \
  --name opencase \
  opencase:latest

# Check logs
docker logs -f opencase

# Health check
curl http://localhost:3000/api/health
```

### Monitoring & Debugging

```bash
# View Cloudflare Workers logs
npx wrangler pages deployment tail --project-name opencase

# Check D1 database size
npx wrangler d1 info opencase-db

# Query production database
npx wrangler d1 execute opencase-db --command "SELECT COUNT(*) FROM users"

# List KV keys
npx wrangler kv:key list --namespace-id=your-kv-id
```

---

## Additional Resources

### Documentation Files

- **[ARCHITECTURE.md](./design/ARCHITECTURE.md)** - Detailed architecture design
- **[API.md](./design/API.md)** - Complete API specification
- **[DATABASE.md](./design/DATABASE.md)** - Database schema details
- **[UI-UX-SPEC.md](./design/UI-UX-SPEC.md)** - UI/UX guidelines
- **[COMMON-INDICES.md](./docs/COMMON-INDICES.md)** - Index symbol reference

### External References

- **Hono Documentation**: https://hono.dev/
- **Cloudflare D1 Docs**: https://developers.cloudflare.com/d1/
- **Cloudflare KV Docs**: https://developers.cloudflare.com/kv/
- **Zerodha Kite Docs**: https://kite.trade/docs/connect/v3/
- **AngelOne API Docs**: https://smartapi.angelbroking.com/docs

---

## Best Practices Summary

When working with OpenCase, remember:

1. ✅ **Always use TypeScript** - No plain JS in src/
2. ✅ **Encrypt sensitive data** - Use `encrypt()` from utils
3. ✅ **Parameterized queries** - Prevent SQL injection
4. ✅ **Validate user input** - Check types, ranges, formats
5. ✅ **Use response helpers** - `successResponse()`, `errorResponse()`
6. ✅ **Check authentication** - Use `getUserSession()` middleware
7. ✅ **Handle errors gracefully** - Try/catch with logging
8. ✅ **Use broker factory** - Don't instantiate brokers directly
9. ✅ **Test locally first** - Run migrations and seeds
10. ✅ **Follow naming conventions** - kebab-case files, camelCase functions

---

**For Questions or Issues:**
- Check existing documentation in `design/` and `docs/`
- Review recent git commits for implementation examples
- Test changes locally before deploying
- Use TypeScript types for guidance

**Happy Coding! 🚀**
