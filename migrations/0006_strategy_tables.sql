-- Strategy Engine & Role based Access Control Migration

-- ============================================
-- USERS / ACCOUNTS TABLE UPDATE
-- ============================================

-- Add role column to accounts table if it doesn't exist
-- SQLite doesn't support IF NOT EXISTS for column additions, so we have to be careful
-- but since this is a migration file run by wrangler, it's safer.
-- Note: 'accounts' table is used for auth in this app (based on auth.ts), not 'users'.
-- The previous migration 0004_user_auth.sql mentions 'users' table but auth.ts uses 'accounts'.
-- We'll assume 'accounts' is the main table based on auth.ts

ALTER TABLE accounts ADD COLUMN role TEXT DEFAULT 'user';

-- ============================================
-- STRATEGIES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS strategies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    owner_id INTEGER NOT NULL,            -- Links to accounts.id
    language TEXT DEFAULT 'python',
    status TEXT DEFAULT 'draft',          -- draft, pending_approval, live, archived
    visibility TEXT DEFAULT 'private',    -- private, public
    
    -- Performance metrics snapshot
    cagr REAL,
    max_drawdown REAL,
    win_rate REAL,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (owner_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_strategies_owner ON strategies(owner_id);
CREATE INDEX IF NOT EXISTS idx_strategies_status ON strategies(status);

-- ============================================
-- STRATEGY VERSIONS
-- ============================================

CREATE TABLE IF NOT EXISTS strategy_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    strategy_id INTEGER NOT NULL,
    version_tag TEXT NOT NULL,            -- e.g., 'v1.0.0'
    code_content TEXT,                    -- The actual python code (if stored in DB)
    code_path TEXT,                       -- Or path/url to code
    changelog TEXT,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE CASCADE,
    UNIQUE(strategy_id, version_tag)
);

-- ============================================
-- STRATEGY RUNS (Backtests & Live)
-- ============================================

CREATE TABLE IF NOT EXISTS strategy_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    strategy_id INTEGER NOT NULL,
    version_id INTEGER,
    type TEXT NOT NULL,                   -- 'backtest', 'live'
    status TEXT DEFAULT 'pending',        -- pending, running, completed, failed
    
    -- Configuration
    parameters JSON,                      -- JSON string of params used
    universe TEXT,                        -- e.g., 'NIFTY50'
    timeframe TEXT,                       -- e.g., '1day'
    start_date DATETIME,
    end_date DATETIME,
    
    -- Results
    result_metrics JSON,                  -- JSON string of results
    result_trades JSON,                   -- JSON string of trades (or link to separate table)
    logs TEXT,
    error_message TEXT,
    
    started_at DATETIME,
    completed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE CASCADE,
    FOREIGN KEY (version_id) REFERENCES strategy_versions(id)
);

CREATE INDEX IF NOT EXISTS idx_runs_strategy ON strategy_runs(strategy_id);

-- ============================================
-- GENERATED SIGNALS
-- ============================================

CREATE TABLE IF NOT EXISTS signals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    strategy_id INTEGER NOT NULL,
    run_id INTEGER,                       -- Link to verify which run generated it
    
    symbol TEXT NOT NULL,
    exchange TEXT DEFAULT 'NSE',
    signal_type TEXT NOT NULL,            -- BUY, SELL
    quantity INTEGER,
    price REAL,
    confidence REAL,
    
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    valid_until DATETIME,
    
    status TEXT DEFAULT 'pending',        -- pending, executed, ignored, expired
    execution_order_id TEXT,              -- Link to broker order ID if executed
    
    FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE CASCADE,
    FOREIGN KEY (run_id) REFERENCES strategy_runs(id) ON DELETE CASCADE
);
