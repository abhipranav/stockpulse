import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { Env } from "./types";
import { authRoutes } from "./routes/auth";
import { stockRoutes } from "./routes/stocks";
import { watchlistRoutes } from "./routes/watchlist";
import { alertRoutes } from "./routes/alerts";
import { handleCron } from "./cron";

const app = new Hono<{ Bindings: Env }>();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: ["http://localhost:3000", "https://stockpulse.vercel.app"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["X-Data-Source"],
    credentials: true,
  })
);

// Health check
app.get("/api/health", (c) => {
  return c.json({ status: "ok", service: "stockpulse-api", version: "0.1.0" });
});

// Routes
app.route("/api/auth", authRoutes);
app.route("/api/stocks", stockRoutes);
app.route("/api/watchlist", watchlistRoutes);
app.route("/api/alerts", alertRoutes);

// 404 handler
app.notFound((c) => c.json({ error: "Not found" }, 404));

// Global error handler
app.onError((err, c) => {
  console.error("Unhandled error:", err);
  return c.json({ error: "Internal server error" }, 500);
});

export default {
  fetch: app.fetch,
  scheduled: handleCron,
};
