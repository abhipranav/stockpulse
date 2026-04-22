import type { ExportedHandler } from "@cloudflare/workers-types";
import type { Env } from "../types";
import { getQuotes } from "../services/yahoo-finance";

export async function handleCron(
  event: ScheduledEvent,
  env: Env,
  ctx: ExecutionContext
) {
  const hour = new Date().getUTCHours();
  const minute = new Date().getUTCMinutes();

  // Every 15 min during market hours (9am-4pm ET = 14:00-21:00 UTC)
  if (hour >= 14 && hour < 21 && minute % 15 === 0) {
    ctx.waitUntil(refreshQuotes(env));
    ctx.waitUntil(checkAlerts(env));
  }

  // Daily at 6pm ET (23:00 UTC) on weekdays
  if (hour === 23 && minute === 0 && new Date().getUTCDay() >= 1 && new Date().getUTCDay() <= 5) {
    ctx.waitUntil(refreshDailyPrices(env));
  }

  // Weekly on Sunday at midnight UTC
  if (new Date().getUTCDay() === 0 && hour === 0 && minute === 0) {
    ctx.waitUntil(refreshFundamentals(env));
  }
}

async function refreshQuotes(env: Env): Promise<void> {
  try {
    // Get all active stock symbols
    const usStocks = await env.DB.prepare(
      "SELECT symbol FROM stocks WHERE exchange = 'US' AND is_active = 1"
    ).all<{ symbol: string }>();

    const nseStocks = await env.DB.prepare(
      "SELECT symbol FROM stocks WHERE exchange = 'NSE' AND is_active = 1"
    ).all<{ symbol: string }>();

    // Batch fetch quotes (Yahoo allows ~100 symbols per request)
    const usSymbols = usStocks.results.map((s) => s.symbol);
    const nseSymbols = nseStocks.results.map((s) => s.symbol);

    // Fetch in batches of 50
    for (let i = 0; i < usSymbols.length; i += 50) {
      const batch = usSymbols.slice(i, i + 50);
      const quotes = await getQuotes(batch, env);
      // Quotes are already cached in KV by getQuotes
    }

    for (let i = 0; i < nseSymbols.length; i += 50) {
      const batch = nseSymbols.slice(i, i + 50);
      await getQuotes(batch, env);
    }

    // Store batch quotes in KV for listing pages
    const allUsQuotes = await getQuotes(usSymbols.slice(0, 100), env);
    const usQuotesObj = Object.fromEntries(allUsQuotes);
    await env.CACHE.put("quotes:us", JSON.stringify(usQuotesObj), {
      expirationTtl: 900,
    });

    console.log(
      `Refreshed quotes: ${usSymbols.length} US, ${nseSymbols.length} NSE`
    );
  } catch (err) {
    console.error("refreshQuotes error:", err);
  }
}

async function refreshDailyPrices(env: Env): Promise<void> {
  try {
    const stocks = await env.DB.prepare(
      "SELECT symbol FROM stocks WHERE is_active = 1"
    ).all<{ symbol: string }>();

    // Process in batches of 10 (Yahoo chart API)
    for (let i = 0; i < stocks.results.length; i += 10) {
      const batch = stocks.results.slice(i, i + 10);

      for (const stock of batch) {
        try {
          const { getChart } = await import("../services/yahoo-finance");
          const chartData = await getChart(stock.symbol, "5d", "1d", env);
          if (!chartData) continue;

          const timestamps = chartData.timestamp;
          const closes = chartData.indicators.quote[0].close;
          const opens = chartData.indicators.quote[0].open;
          const highs = chartData.indicators.quote[0].high;
          const lows = chartData.indicators.quote[0].low;
          const volumes = chartData.indicators.quote[0].volume;

          for (let j = 0; j < timestamps.length; j++) {
            if (closes[j] === null || closes[j] === undefined) continue;

            const date = new Date(timestamps[j] * 1000)
              .toISOString()
              .split("T")[0];

            await env.DB.prepare(
              `INSERT OR REPLACE INTO stock_prices (symbol, date, open, high, low, close, volume)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
              .bind(
                stock.symbol,
                date,
                opens[j],
                highs[j],
                lows[j],
                closes[j],
                volumes[j]
              )
              .run();
          }
        } catch (err) {
          console.error(`Error refreshing prices for ${stock.symbol}:`, err);
        }
      }

      // Small delay between batches to avoid rate limiting
      await new Promise((r) => setTimeout(r, 500));
    }

    console.log(`Refreshed daily prices for ${stocks.results.length} stocks`);
  } catch (err) {
    console.error("refreshDailyPrices error:", err);
  }
}

async function refreshFundamentals(env: Env): Promise<void> {
  try {
    const stocks = await env.DB.prepare(
      "SELECT symbol FROM stocks WHERE is_active = 1"
    ).all<{ symbol: string }>();

    for (let i = 0; i < stocks.results.length; i += 5) {
      const batch = stocks.results.slice(i, i + 5);

      for (const stock of batch) {
        try {
          const { getQuoteSummary } = await import(
            "../services/yahoo-finance"
          );
          const summary = await getQuoteSummary(stock.symbol, env);
          if (!summary) continue;

          // Extract and store fundamentals
          const fd = (summary.financialData || {}) as Record<string, unknown>;
          const ks = (summary.defaultKeyStatistics || {}) as Record<
            string,
            unknown
          >;
          const sd = (summary.summaryDetail || {}) as Record<string, unknown>;

          const getRaw = (obj: Record<string, unknown>, key: string) =>
            (obj[key] as { raw?: number } | undefined)?.raw ?? null;

          await env.DB.prepare(
            `INSERT OR REPLACE INTO stock_fundamentals (
              symbol, pe_ratio, pb_ratio, roe, roa, debt_to_equity,
              current_ratio, gross_margin, operating_margin, net_margin,
              dividend_yield, payout_ratio, eps, revenue, net_income,
              total_assets, total_liabilities, total_equity,
              free_cash_flow, shares_outstanding, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
          )
            .bind(
              stock.symbol,
              getRaw(sd, "trailingPE"),
              getRaw(ks, "priceToBook"),
              getRaw(ks, "returnOnEquity"),
              getRaw(ks, "returnOnAssets"),
              getRaw(fd, "debtToEquity"),
              getRaw(fd, "currentRatio"),
              getRaw(fd, "grossMargins"),
              getRaw(fd, "operatingMargins"),
              getRaw(fd, "profitMargins"),
              getRaw(sd, "dividendYield"),
              getRaw(sd, "payoutRatio"),
              getRaw(ks, "trailingEps"),
              getRaw(fd, "totalRevenue"),
              getRaw(fd, "netIncomeToCommon"),
              getRaw(fd, "totalAssets"),
              getRaw(fd, "totalLiab"),
              getRaw(fd, "totalStockholderEquity"),
              getRaw(fd, "freeCashflow"),
              getRaw(ks, "sharesOutstanding")
            )
            .run();
        } catch (err) {
          console.error(
            `Error refreshing fundamentals for ${stock.symbol}:`,
            err
          );
        }
      }

      await new Promise((r) => setTimeout(r, 1000));
    }

    console.log(
      `Refreshed fundamentals for ${stocks.results.length} stocks`
    );
  } catch (err) {
    console.error("refreshFundamentals error:", err);
  }
}

async function checkAlerts(env: Env): Promise<void> {
  try {
    // Get all untriggered alerts
    const alerts = await env.DB.prepare(
      `SELECT a.id, a.user_id, a.symbol, a.target_price, a.condition
       FROM price_alerts a
       WHERE a.is_triggered = 0`
    ).all<{
      id: number;
      user_id: number;
      symbol: string;
      target_price: number;
      condition: string;
    }>();

    if (alerts.results.length === 0) return;

    // Get current prices for all alert symbols
    const symbols = [...new Set(alerts.results.map((a) => a.symbol))];
    const quotes = await getQuotes(symbols, env);

    for (const alert of alerts.results) {
      const quote = quotes.get(alert.symbol);
      if (!quote?.regularMarketPrice) continue;

      const currentPrice = quote.regularMarketPrice;
      const triggered =
        (alert.condition === "above" && currentPrice >= alert.target_price) ||
        (alert.condition === "below" && currentPrice <= alert.target_price);

      if (triggered) {
        // Mark alert as triggered
        await env.DB.prepare(
          `UPDATE price_alerts SET is_triggered = 1, triggered_at = datetime('now') WHERE id = ?`
        )
          .bind(alert.id)
          .run();

        // Create notification
        const direction = alert.condition === "above" ? "above" : "below";
        const message = `${alert.symbol} is now ${direction} ₹${alert.target_price} (current: $${currentPrice.toFixed(2)})`;

        await env.DB.prepare(
          `INSERT INTO notifications (user_id, alert_id, message) VALUES (?, ?, ?)`
        )
          .bind(alert.user_id, alert.id, message)
          .run();
      }
    }
  } catch (err) {
    console.error("checkAlerts error:", err);
  }
}
