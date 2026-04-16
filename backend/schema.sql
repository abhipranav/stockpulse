-- Users
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Stocks master list
CREATE TABLE IF NOT EXISTS stocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  exchange TEXT NOT NULL,
  sector TEXT,
  industry TEXT,
  market_cap REAL,
  is_active INTEGER DEFAULT 1
);

-- Daily prices
CREATE TABLE IF NOT EXISTS stock_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  date TEXT NOT NULL,
  open REAL,
  high REAL,
  low REAL,
  close REAL,
  adj_close REAL,
  volume INTEGER,
  UNIQUE(symbol, date)
);
CREATE INDEX IF NOT EXISTS idx_prices_symbol_date ON stock_prices(symbol, date);

-- Fundamentals
CREATE TABLE IF NOT EXISTS stock_fundamentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT UNIQUE NOT NULL,
  pe_ratio REAL,
  pb_ratio REAL,
  ps_ratio REAL,
  roe REAL,
  roa REAL,
  debt_to_equity REAL,
  current_ratio REAL,
  gross_margin REAL,
  operating_margin REAL,
  net_margin REAL,
  dividend_yield REAL,
  payout_ratio REAL,
  eps REAL,
  revenue REAL,
  net_income REAL,
  total_assets REAL,
  total_liabilities REAL,
  total_equity REAL,
  free_cash_flow REAL,
  shares_outstanding REAL,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Watchlist
CREATE TABLE IF NOT EXISTS watchlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  symbol TEXT NOT NULL,
  added_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, symbol),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Price alerts
CREATE TABLE IF NOT EXISTS price_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  symbol TEXT NOT NULL,
  target_price REAL NOT NULL,
  condition TEXT NOT NULL,
  is_triggered INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  triggered_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  alert_id INTEGER NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (alert_id) REFERENCES price_alerts(id) ON DELETE CASCADE
);

-- Cache metadata
CREATE TABLE IF NOT EXISTS cache_meta (
  key TEXT PRIMARY KEY,
  updated_at TEXT NOT NULL,
  ttl_seconds INTEGER NOT NULL
);
