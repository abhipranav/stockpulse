import { Hono } from "hono";
import type { Env } from "../types";
import { authMiddleware } from "../middleware/auth";

export const watchlistRoutes = new Hono<{ Bindings: Env }>();

// All watchlist routes require auth
watchlistRoutes.use("*", authMiddleware);

// Get user's watchlist
watchlistRoutes.get("/", async (c) => {
  const userId = c.get("jwtPayload").userId;

  const results = await c.env.DB.prepare(
    `SELECT w.id, w.symbol, w.added_at, s.name, s.exchange, s.sector
     FROM watchlist w
     JOIN stocks s ON w.symbol = s.symbol
     WHERE w.user_id = ?
     ORDER BY w.added_at DESC`
  )
    .bind(userId)
    .all();

  // Get live quotes for watchlist symbols
  const symbols = results.results.map((r: { symbol: string }) => r.symbol);
  if (symbols.length === 0) {
    return c.json({ watchlist: [] });
  }

  const { getQuotes } = await import("../services/yahoo-finance");
  const quotes = await getQuotes(symbols, c.env);

  const watchlistWithPrices = results.results.map(
    (item: { symbol: string; [key: string]: unknown }) => {
      const quote = quotes.get(item.symbol);
      return {
        ...item,
        price: quote?.regularMarketPrice ?? null,
        change: quote?.regularMarketChange ?? null,
        changePercent: quote?.regularMarketChangePercent ?? null,
      };
    }
  );

  return c.json({ watchlist: watchlistWithPrices });
});

// Add stock to watchlist
watchlistRoutes.post("/", async (c) => {
  const userId = c.get("jwtPayload").userId;
  const { symbol } = await c.req.json<{ symbol: string }>();

  if (!symbol) {
    return c.json({ error: "Symbol is required" }, 400);
  }

  // Verify stock exists
  const stock = await c.env.DB.prepare(
    "SELECT symbol FROM stocks WHERE symbol = ? AND is_active = 1"
  )
    .bind(symbol)
    .first();

  if (!stock) {
    return c.json({ error: "Stock not found" }, 404);
  }

  try {
    await c.env.DB.prepare(
      "INSERT INTO watchlist (user_id, symbol) VALUES (?, ?)"
    )
      .bind(userId, symbol)
      .run();
  } catch {
    return c.json({ error: "Stock already in watchlist" }, 409);
  }

  return c.json({ message: "Added to watchlist" }, 201);
});

// Remove stock from watchlist
watchlistRoutes.delete("/:symbol", async (c) => {
  const userId = c.get("jwtPayload").userId;
  const symbol = c.req.param("symbol");

  await c.env.DB.prepare(
    "DELETE FROM watchlist WHERE user_id = ? AND symbol = ?"
  )
    .bind(userId, symbol)
    .run();

  return c.json({ message: "Removed from watchlist" });
});
