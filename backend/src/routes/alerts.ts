import { Hono } from "hono";
import type { Env, PriceAlert } from "../types";
import { authMiddleware } from "../middleware/auth";

export const alertRoutes = new Hono<{ Bindings: Env }>();

alertRoutes.use("*", authMiddleware);

// Get user's alerts
alertRoutes.get("/", async (c) => {
  const userId = c.get("jwtPayload").userId;

  const alerts = await c.env.DB.prepare(
    `SELECT a.id, a.symbol, a.target_price, a.condition, a.is_triggered,
            a.created_at, a.triggered_at, s.name
     FROM price_alerts a
     JOIN stocks s ON a.symbol = s.symbol
     WHERE a.user_id = ?
     ORDER BY a.is_triggered ASC, a.created_at DESC`
  )
    .bind(userId)
    .all<PriceAlert & { name: string }>();

  return c.json({ alerts: alerts.results });
});

// Create alert
alertRoutes.post("/", async (c) => {
  const userId = c.get("jwtPayload").userId;
  const { symbol, target_price, condition } = await c.req.json<{
    symbol: string;
    target_price: number;
    condition: "above" | "below";
  }>();

  if (!symbol || !target_price || !condition) {
    return c.json({ error: "symbol, target_price, and condition are required" }, 400);
  }
  if (!["above", "below"].includes(condition)) {
    return c.json({ error: "condition must be 'above' or 'below'" }, 400);
  }

  const stock = await c.env.DB.prepare(
    "SELECT symbol FROM stocks WHERE symbol = ? AND is_active = 1"
  )
    .bind(symbol)
    .first();

  if (!stock) {
    return c.json({ error: "Stock not found" }, 404);
  }

  const result = await c.env.DB.prepare(
    "INSERT INTO price_alerts (user_id, symbol, target_price, condition) VALUES (?, ?, ?, ?)"
  )
    .bind(userId, symbol, target_price, condition)
    .run();

  return c.json(
    {
      id: result.meta.last_row_id,
      symbol,
      target_price,
      condition,
      is_triggered: 0,
    },
    201
  );
});

// Delete alert
alertRoutes.delete("/:id", async (c) => {
  const userId = c.get("jwtPayload").userId;
  const alertId = c.req.param("id");

  await c.env.DB.prepare(
    "DELETE FROM price_alerts WHERE id = ? AND user_id = ?"
  )
    .bind(alertId, userId)
    .run();

  return c.json({ message: "Alert deleted" });
});

// Get notifications
alertRoutes.get("/notifications", async (c) => {
  const userId = c.get("jwtPayload").userId;

  const notifications = await c.env.DB.prepare(
    `SELECT n.id, n.message, n.is_read, n.created_at, a.symbol, a.target_price, a.condition
     FROM notifications n
     JOIN price_alerts a ON n.alert_id = a.id
     WHERE n.user_id = ?
     ORDER BY n.created_at DESC
     LIMIT 50`
  )
    .bind(userId)
    .all();

  const unreadCount = await c.env.DB.prepare(
    "SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0"
  )
    .bind(userId)
    .first<{ count: number }>();

  return c.json({
    notifications: notifications.results,
    unread: unreadCount?.count ?? 0,
  });
});

// Mark notifications as read
alertRoutes.put("/notifications/read", async (c) => {
  const userId = c.get("jwtPayload").userId;

  await c.env.DB.prepare(
    "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0"
  )
    .bind(userId)
    .run();

  return c.json({ message: "All notifications marked as read" });
});
