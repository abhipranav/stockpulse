import { Hono } from "hono";
import type { Env, Stock, StockFundamentals } from "../types";
import { getQuotes, getChart, getQuoteSummary } from "../services/yahoo-finance";
import { getCached, setCache } from "../services/cache";

export const stockRoutes = new Hono<{ Bindings: Env }>();

// List stocks with optional exchange filter + pagination
stockRoutes.get("/", async (c) => {
  const exchange = c.req.query("exchange") || "US";
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("page_size") || "50");
  const search = c.req.query("search") || "";
  const offset = (page - 1) * pageSize;

  let query = "SELECT * FROM stocks WHERE is_active = 1";
  const binds: unknown[] = [];

  if (exchange) {
    query += " AND exchange = ?";
    binds.push(exchange);
  }
  if (search) {
    query += " AND (symbol LIKE ? OR name LIKE ?)";
    binds.push(`%${search}%`, `%${search}%`);
  }

  query += " ORDER BY market_cap DESC NULLS LAST LIMIT ? OFFSET ?";
  binds.push(pageSize, offset);

  const results = await c.env.DB.prepare(query)
    .bind(...binds)
    .all<Stock>();

  // Get count for pagination
  let countQuery = "SELECT COUNT(*) as total FROM stocks WHERE is_active = 1";
  const countBinds: unknown[] = [];
  if (exchange) {
    countQuery += " AND exchange = ?";
    countBinds.push(exchange);
  }
  if (search) {
    countQuery += " AND (symbol LIKE ? OR name LIKE ?)";
    countBinds.push(`%${search}%`, `%${search}%`);
  }

  const countResult = await c.env.DB.prepare(countQuery)
    .bind(...countBinds)
    .first<{ total: number }>();

  // Try to get live quotes from KV cache
  const symbols = results.results.map((s) => s.symbol);
  const quotes = await getQuotes(symbols, c.env);

  const stocksWithQuotes = results.results.map((stock) => {
    const quote = quotes.get(stock.symbol);
    return {
      ...stock,
      price: quote?.regularMarketPrice ?? null,
      change: quote?.regularMarketChange ?? null,
      changePercent: quote?.regularMarketChangePercent ?? null,
      volume: quote?.regularMarketVolume ?? null,
    };
  });

  return c.json({
    stocks: stocksWithQuotes,
    pagination: {
      page,
      page_size: pageSize,
      total: countResult?.total ?? 0,
      total_pages: Math.ceil((countResult?.total ?? 0) / pageSize),
    },
  });
});

// Get single stock detail
stockRoutes.get("/:symbol", async (c) => {
  const symbol = c.req.param("symbol");

  // Get from D1
  const stock = await c.env.DB.prepare(
    "SELECT * FROM stocks WHERE symbol = ? AND is_active = 1"
  )
    .bind(symbol)
    .first<Stock>();

  if (!stock) {
    return c.json({ error: "Stock not found" }, 404);
  }

  // Get live quote
  const quotes = await getQuotes([symbol], c.env);
  const quote = quotes.get(symbol);

  // Get fundamentals from D1
  const fundamentals = await c.env.DB.prepare(
    "SELECT * FROM stock_fundamentals WHERE symbol = ?"
  )
    .bind(symbol)
    .first<StockFundamentals>();

  // If no fundamentals in D1, try fetching from Yahoo
  let fundData = fundamentals;
  if (!fundamentals) {
    const summary = await getQuoteSummary(symbol, c.env);
    if (summary) {
      fundData = extractFundamentals(summary) as StockFundamentals;
    }
  }

  return c.json({
    stock,
    quote: quote
      ? {
          price: quote.regularMarketPrice,
          change: quote.regularMarketChange,
          changePercent: quote.regularMarketChangePercent,
          volume: quote.regularMarketVolume,
          marketCap: quote.marketCap,
          fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
          fiftyTwoWeekLow: quote.fiftyTwoWeekLow,
          trailingPE: quote.trailingPE,
          dividendYield: quote.dividendYield,
        }
      : null,
    fundamentals: fundData,
  });
});

// Get chart data
stockRoutes.get("/:symbol/chart", async (c) => {
  const symbol = c.req.param("symbol");
  const range = c.req.query("range") || "1y";
  const interval = c.req.query("interval") || "1d";

  // Try KV cache first
  const cacheKey = `chart:${symbol}:${range}`;
  const cached = await getCached(cacheKey, c.env);
  if (cached) {
    return c.json({ source: "cache", data: cached });
  }

  // Try D1 for historical data
  const days = rangeToDays(range);
  const d1Prices = await c.env.DB.prepare(
    "SELECT date, open, high, low, close, volume FROM stock_prices WHERE symbol = ? ORDER BY date DESC LIMIT ?"
  )
    .bind(symbol, days)
    .all();

  if (d1Prices.results.length > 10) {
    return c.json({
      source: "database",
      data: d1Prices.results.reverse(),
    });
  }

  // Fallback to Yahoo Finance
  const chartData = await getChart(symbol, range, interval, c.env);
  if (chartData) {
    return c.json({ source: "yahoo", data: chartData });
  }

  return c.json({ error: "No chart data available" }, 404);
});

// Search stocks
stockRoutes.get("/search/:query", async (c) => {
  const query = c.req.param("query");

  const results = await c.env.DB.prepare(
    "SELECT symbol, name, exchange, sector FROM stocks WHERE (symbol LIKE ? OR name LIKE ?) AND is_active = 1 LIMIT 20"
  )
    .bind(`${query}%`, `${query}%`)
    .all();

  return c.json({ results: results.results });
});

function rangeToDays(range: string): number {
  const map: Record<string, number> = {
    "1m": 30,
    "3m": 90,
    "6m": 180,
    "1y": 365,
    "5y": 1825,
    max: 3650,
  };
  return map[range] ?? 365;
}

function extractFundamentals(
  summary: Record<string, unknown>
): Partial<StockFundamentals> {
  const fd = (summary.financialData || {}) as Record<string, unknown>;
  const ks = (summary.defaultKeyStatistics || {}) as Record<string, unknown>;
  const sd = (summary.summaryDetail || {}) as Record<string, unknown>;

  return {
    pe_ratio: Number((sd.trailingPE as { raw?: number })?.raw ?? 0) || null,
    pb_ratio: Number((ks.priceToBook as { raw?: number })?.raw ?? 0) || null,
    roe: Number((ks.returnOnEquity as { raw?: number })?.raw ?? 0) || null,
    debt_to_equity:
      Number((fd.debtToEquity as { raw?: number })?.raw ?? 0) || null,
    current_ratio:
      Number((fd.currentRatio as { raw?: number })?.raw ?? 0) || null,
    gross_margin:
      Number((fd.grossMargins as { raw?: number })?.raw ?? 0) || null,
    operating_margin:
      Number((fd.operatingMargins as { raw?: number })?.raw ?? 0) || null,
    dividend_yield:
      Number((sd.dividendYield as { raw?: number })?.raw ?? 0) || null,
    eps: Number((ks.trailingEps as { raw?: number })?.raw ?? 0) || null,
    revenue: Number((fd.totalRevenue as { raw?: number })?.raw ?? 0) || null,
    net_income:
      Number((fd.netIncomeToCommon as { raw?: number })?.raw ?? 0) || null,
    total_equity:
      Number((fd.totalStockholderEquity as { raw?: number })?.raw ?? 0) ||
      null,
    free_cash_flow:
      Number((fd.freeCashflow as { raw?: number })?.raw ?? 0) || null,
    shares_outstanding:
      Number((ks.sharesOutstanding as { raw?: number })?.raw ?? 0) || null,
  };
}
