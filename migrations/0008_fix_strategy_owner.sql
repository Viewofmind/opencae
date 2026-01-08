-- Fix Strategy Owner Foreign Key
-- Strategies should be owned by 'users' (App Users), not 'accounts' (Legacy/Broker)

CREATE TABLE strategies_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    owner_id INTEGER NOT NULL,            -- Links to users.id
    language TEXT DEFAULT 'python',
    status TEXT DEFAULT 'draft',          -- draft, pending_approval, live, archived
    visibility TEXT DEFAULT 'private',    -- private, public
    
    -- Performance metrics snapshot
    cagr REAL,
    max_drawdown REAL,
    win_rate REAL,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Copy existing data
INSERT INTO strategies_new (id, name, description, owner_id, language, status, visibility, cagr, max_drawdown, win_rate, created_at, updated_at)
SELECT id, name, description, owner_id, language, status, visibility, cagr, max_drawdown, win_rate, created_at, updated_at FROM strategies;

-- Indices
CREATE INDEX idx_strategies_owner_new ON strategies_new(owner_id);
CREATE INDEX idx_strategies_status_new ON strategies_new(status);

-- Drop old table and rename
DROP TABLE strategies;
ALTER TABLE strategies_new RENAME TO strategies;

-- Re-create indices (renaming table might carry them but good to be sure with explicit names, though SQLite renames indices too)
-- Dropping table drops its indices.
CREATE INDEX IF NOT EXISTS idx_strategies_owner ON strategies(owner_id);
CREATE INDEX IF NOT EXISTS idx_strategies_status ON strategies(status);
