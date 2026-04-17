export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  JWT_SECRET: string;
  ALPHA_VANTAGE_API_KEY: string;
}

export interface User {
  id: number;
  email: string;
  password_hash: string;
  name: string | null;
  created_at: string;
}

export interface Stock {
  id: number;
  symbol: string;
  name: string;
  exchange: string;
  sector: string | null;
  industry: string | null;
  market_cap: number | null;
  is_active: number;
}

export interface StockPrice {
  id: number;
  symbol: string;
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  adj_close: number | null;
  volume: number | null;
}

export interface StockFundamentals {
  id: number;
  symbol: string;
  pe_ratio: number | null;
  pb_ratio: number | null;
  ps_ratio: number | null;
  roe: number | null;
  roa: number | null;
  debt_to_equity: number | null;
  current_ratio: number | null;
  gross_margin: number | null;
  operating_margin: number | null;
  net_margin: number | null;
  dividend_yield: number | null;
  payout_ratio: number | null;
  eps: number | null;
  revenue: number | null;
  net_income: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  total_equity: number | null;
  free_cash_flow: number | null;
  shares_outstanding: number | null;
  updated_at: string;
}

export interface WatchlistItem {
  id: number;
  user_id: number;
  symbol: string;
  added_at: string;
}

export interface PriceAlert {
  id: number;
  user_id: number;
  symbol: string;
  target_price: number;
  condition: "above" | "below";
  is_triggered: number;
  created_at: string;
  triggered_at: string | null;
}

export interface Notification {
  id: number;
  user_id: number;
  alert_id: number;
  message: string;
  is_read: number;
  created_at: string;
}

// Yahoo Finance response types
export interface YahooQuote {
  symbol: string;
  shortName?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketVolume?: number;
  marketCap?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  trailingPE?: number;
  dividendYield?: number;
}

export interface YahooChartResult {
  meta: {
    symbol: string;
    currency: string;
    regularMarketPrice: number;
  };
  timestamp: number[];
  indicators: {
    quote: {
      open: (number | null)[];
      high: (number | null)[];
      low: (number | null)[];
      close: (number | null)[];
      volume: (number | null)[];
    }[];
  };
}

export interface JwtPayload {
  userId: number;
  email: string;
  exp: number;
}
