import type { Env, YahooQuote, YahooChartResult } from "../types";

const YF_QUOTE_URL = "https://query1.finance.yahoo.com/v7/finance/quote";
const YF_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart";
const YF_QUOTE_SUMMARY_URL =
  "https://query1.finance.yahoo.com/v10/finance/quoteSummary";

const COMMON_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

async function fetchWithRetry(
  url: string,
  retries = 3,
  backoffMs = 1000
): Promise<Response> {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const resp = await fetch(url, { headers: COMMON_HEADERS });
      if (resp.ok) return resp;
      if (resp.status === 429 && attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, backoffMs * (attempt + 1)));
        continue;
      }
      return resp;
    } catch (err) {
      if (attempt === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, backoffMs * (attempt + 1)));
    }
  }
  throw new Error("Max retries exceeded");
}

export async function getQuotes(
  symbols: string[],
  env: Env
): Promise<Map<string, YahooQuote>> {
  const symbolsParam = symbols.join(",");
  const cacheKey = `quotes:${symbolsParam}`;

  // Check KV cache first
  const cached = await env.CACHE.get(cacheKey, "json");
  if (cached) return new Map(Object.entries(cached as Record<string, YahooQuote>));

  try {
    const resp = await fetchWithRetry(
      `${YF_QUOTE_URL}?symbols=${symbolsParam}`
    );
    if (!resp.ok) throw new Error(`Yahoo quote API returned ${resp.status}`);

    const data = (await resp.json()) as {
      quoteResponse: { result: YahooQuote[] };
    };
    const quotes = data.quoteResponse.result;
    const map = new Map<string, YahooQuote>();
    for (const q of quotes) {
      map.set(q.symbol, q);
    }

    // Cache for 15 minutes
    const obj = Object.fromEntries(map);
    await env.CACHE.put(cacheKey, JSON.stringify(obj), {
      expirationTtl: 900,
    });

    return map;
  } catch (err) {
    console.error("Yahoo Finance quote error:", err);
    return new Map();
  }
}

export async function getChart(
  symbol: string,
  range: string = "1y",
  interval: string = "1d",
  env: Env
): Promise<YahooChartResult | null> {
  const cacheKey = `chart:${symbol}:${range}`;

  const cached = await env.CACHE.get(cacheKey, "json");
  if (cached) return cached as YahooChartResult;

  try {
    const resp = await fetchWithRetry(
      `${YF_CHART_URL}/${symbol}?range=${range}&interval=${interval}`
    );
    if (!resp.ok) throw new Error(`Yahoo chart API returned ${resp.status}`);

    const data = (await resp.json()) as {
      chart: { result: YahooChartResult[]; error: { description?: string } | null };
    };

    if (data.chart.error || !data.chart.result?.length) {
      throw new Error(data.chart.error?.description || "No chart data");
    }

    const result = data.chart.result[0];

    // Cache for 1 hour
    await env.CACHE.put(cacheKey, JSON.stringify(result), {
      expirationTtl: 3600,
    });

    return result;
  } catch (err) {
    console.error(`Yahoo chart error for ${symbol}:`, err);
    return null;
  }
}

export async function getQuoteSummary(
  symbol: string,
  env: Env
): Promise<Record<string, unknown> | null> {
  const cacheKey = `fundamentals:${symbol}`;

  const cached = await env.CACHE.get(cacheKey, "json");
  if (cached) return cached as Record<string, unknown>;

  try {
    const modules =
      "financialData,defaultKeyStatistics,summaryDetail,summaryProfile,earnings";
    const resp = await fetchWithRetry(
      `${YF_QUOTE_SUMMARY_URL}/${symbol}?modules=${modules}`
    );
    if (!resp.ok) throw new Error(`Yahoo summary API returned ${resp.status}`);

    const data = (await resp.json()) as {
      quoteSummary: { result: Record<string, unknown>[]; error: unknown };
    };

    if (data.quoteSummary.error || !data.quoteSummary.result?.length) {
      throw new Error("No summary data");
    }

    const result = data.quoteSummary.result[0];

    // Cache for 24 hours
    await env.CACHE.put(cacheKey, JSON.stringify(result), {
      expirationTtl: 86400,
    });

    return result;
  } catch (err) {
    console.error(`Yahoo summary error for ${symbol}:`, err);
    return null;
  }
}

// Alpha Vantage fallback
export async function getAlphaVantageDaily(
  symbol: string,
  env: Env
): Promise<Record<string, unknown> | null> {
  if (!env.ALPHA_VANTAGE_API_KEY) return null;

  try {
    const url =
      symbol.endsWith(".NS")
        ? `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${symbol}&apikey=${env.ALPHA_VANTAGE_API_KEY}`
        : `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${symbol}&apikey=${env.ALPHA_VANTAGE_API_KEY}`;

    const resp = await fetch(url);
    if (!resp.ok) return null;

    const data = (await resp.json()) as Record<string, unknown>;
    if (data["Note"] || data["Information"]) return null; // rate limited

    return data;
  } catch (err) {
    console.error(`Alpha Vantage error for ${symbol}:`, err);
    return null;
  }
}
