-- Live Trading Tables

-- 1. Portfolios table (User investment instances)
CREATE TABLE IF NOT EXISTS portfolios (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    user_id TEXT NOT NULL,
    strategy_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active', -- active, paused, liquidated
    capital_allocated DECIMAL(20, 2) NOT NULL,
    current_value DECIMAL(20, 2),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (strategy_id) REFERENCES strategies(id)
);

-- 2. Portfolio Holdings table (Actual stocks owned in a portfolio)
CREATE TABLE IF NOT EXISTS portfolio_holdings (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    portfolio_id TEXT NOT NULL,
    ticker TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    avg_buy_price DECIMAL(20, 2),
    current_price DECIMAL(20, 2),
    weight DECIMAL(5, 4), -- e.g. 0.25 for 25%
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (portfolio_id) REFERENCES portfolios(id)
);

-- 3. Update Signals table (Add target_portfolio column for rebalancing)
-- SQLite doesn't support generic ALTER TABLE ADD COLUMN IF NOT EXISTS in one go easily for complex types, 
-- but we can add nullable column.
ALTER TABLE signals ADD COLUMN target_portfolio TEXT; -- JSON string: {"RELIANCE.NS": 0.25, ...}
