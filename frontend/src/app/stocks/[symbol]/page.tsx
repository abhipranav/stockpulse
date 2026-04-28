"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiFetch, formatNumber, formatPercent } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { Eye, Bell, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface StockDetail {
  stock: {
    id: number;
    symbol: string;
    name: string;
    exchange: string;
    sector: string | null;
    industry: string | null;
    market_cap: number | null;
  };
  quote: {
    price: number | null;
    change: number | null;
    changePercent: number | null;
    volume: number | null;
    marketCap: number | null;
    fiftyTwoWeekHigh: number | null;
    fiftyTwoWeekLow: number | null;
    trailingPE: number | null;
    dividendYield: number | null;
  } | null;
  fundamentals: Record<string, unknown> | null;
}

export default function StockDetailPage() {
  const params = useParams();
  const symbol = params.symbol as string;
  const { token } = useAuthStore();

  const [data, setData] = useState<StockDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartRange, setChartRange] = useState("1y");
  const [inWatchlist, setInWatchlist] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertPrice, setAlertPrice] = useState("");
  const [alertCondition, setAlertCondition] = useState("above");

  useEffect(() => {
    apiFetch<StockDetail>(`/api/stocks/${symbol}`)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [symbol]);

  useEffect(() => {
    if (token) {
      apiFetch<{ watchlist: { symbol: string }[] }>("/api/watchlist")
        .then((d) => setInWatchlist(d.watchlist.some((w) => w.symbol === symbol)))
        .catch(() => {});
    }
  }, [symbol, token]);

  const addToWatchlist = async () => {
    try {
      await apiFetch("/api/watchlist", {
        method: "POST",
        body: JSON.stringify({ symbol }),
      });
      setInWatchlist(true);
    } catch (err) {
      console.error(err);
    }
  };

  const removeFromWatchlist = async () => {
    try {
      await apiFetch(`/api/watchlist/${symbol}`, { method: "DELETE" });
      setInWatchlist(false);
    } catch (err) {
      console.error(err);
    }
  };

  const createAlert = async () => {
    try {
      await apiFetch("/api/alerts", {
        method: "POST",
        body: JSON.stringify({
          symbol,
          target_price: parseFloat(alertPrice),
          condition: alertCondition,
        }),
      });
      setShowAlertModal(false);
      setAlertPrice("");
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        Loading stock data...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <p className="text-muted-foreground">Stock not found.</p>
        <Link href="/stocks" className="text-primary hover:underline mt-2 inline-block">
          ← Back to stocks
        </Link>
      </div>
    );
  }

  const { stock, quote, fundamentals } = data;
  const isPositive = quote?.change != null && quote.change >= 0;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Back link */}
      <Link
        href="/stocks"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to stocks
      </Link>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{stock.symbol}</h1>
            <span className="text-sm text-muted-foreground bg-muted px-2 py-0.5 rounded">
              {stock.exchange === "NSE" ? "NSE" : stock.exchange}
            </span>
          </div>
          <p className="text-lg text-muted-foreground mt-1">{stock.name}</p>
          {stock.sector && (
            <p className="text-sm text-muted-foreground">{stock.sector}</p>
          )}
        </div>

        {quote && (
          <div className="text-right">
            <div className="text-4xl font-bold font-mono">
              ${quote.price?.toFixed(2)}
            </div>
            <div
              className={`text-lg font-mono ${
                isPositive ? "text-emerald-500" : "text-red-500"
              }`}
            >
              {quote.change != null
                ? `${isPositive ? "+" : ""}${quote.change.toFixed(2)}`
                : ""}{" "}
              ({formatPercent(quote.changePercent)})
            </div>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 mb-8">
        {token && (
          <>
            <button
              onClick={inWatchlist ? removeFromWatchlist : addToWatchlist}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium ${
                inWatchlist
                  ? "bg-primary text-primary-foreground"
                  : "border border-input hover:bg-accent"
              }`}
            >
              <Eye className="h-4 w-4" />
              {inWatchlist ? "In Watchlist" : "Add to Watchlist"}
            </button>
            <button
              onClick={() => setShowAlertModal(true)}
              className="inline-flex items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              <Bell className="h-4 w-4" />
              Set Alert
            </button>
          </>
        )}
      </div>

      {/* Chart placeholder */}
      <div className="rounded-lg border bg-card p-6 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Price Chart</h2>
          <div className="flex gap-1">
            {["1m", "3m", "6m", "1y", "5y"].map((r) => (
              <button
                key={r}
                onClick={() => setChartRange(r)}
                className={`rounded px-2 py-1 text-xs font-medium ${
                  chartRange === r
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent"
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="h-64 flex items-center justify-center text-muted-foreground border rounded-md bg-muted/30">
          TradingView Lightweight Charts will render here
        </div>
      </div>

      {/* Key Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Market Cap", value: formatNumber(quote?.marketCap ?? stock.market_cap) },
          { label: "P/E Ratio", value: quote?.trailingPE?.toFixed(2) ?? "—" },
          { label: "52W High", value: quote?.fiftyTwoWeekHigh?.toFixed(2) ? `$${quote.fiftyTwoWeekHigh.toFixed(2)}` : "—" },
          { label: "52W Low", value: quote?.fiftyTwoWeekLow?.toFixed(2) ? `$${quote.fiftyTwoWeekLow.toFixed(2)}` : "—" },
          { label: "Volume", value: quote?.volume?.toLocaleString() ?? "—" },
          { label: "Dividend Yield", value: quote?.dividendYield ? `${(quote.dividendYield * 100).toFixed(2)}%` : "—" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg border bg-card p-4">
            <div className="text-sm text-muted-foreground">{stat.label}</div>
            <div className="text-lg font-semibold font-mono mt-1">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Fundamentals */}
      {fundamentals && (
        <div className="rounded-lg border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">Fundamentals</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "P/B Ratio", key: "pb_ratio" },
              { label: "ROE", key: "roe" },
              { label: "ROA", key: "roa" },
              { label: "Debt/Equity", key: "debt_to_equity" },
              { label: "Current Ratio", key: "current_ratio" },
              { label: "Gross Margin", key: "gross_margin" },
              { label: "Operating Margin", key: "operating_margin" },
              { label: "Net Margin", key: "net_margin" },
              { label: "EPS", key: "eps" },
              { label: "Revenue", key: "revenue" },
              { label: "Net Income", key: "net_income" },
              { label: "Free Cash Flow", key: "free_cash_flow" },
            ].map((item) => {
              const val = fundamentals[item.key];
              const numVal = typeof val === "number" ? val : null;
              return (
                <div key={item.key}>
                  <div className="text-sm text-muted-foreground">{item.label}</div>
                  <div className="font-mono">
                    {numVal != null
                      ? item.key === "revenue" ||
                        item.key === "net_income" ||
                        item.key === "free_cash_flow"
                        ? formatNumber(numVal)
                        : numVal.toFixed(2)
                      : "—"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alert Modal */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="rounded-lg border bg-card p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              Set Price Alert for {symbol}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Target Price ($)</label>
                <input
                  type="number"
                  value={alertPrice}
                  onChange={(e) => setAlertPrice(e.target.value)}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Condition</label>
                <select
                  value={alertCondition}
                  onChange={(e) => setAlertCondition(e.target.value)}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="above">Price goes above</option>
                  <option value="below">Price goes below</option>
                </select>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={createAlert}
                  className="flex-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Create Alert
                </button>
                <button
                  onClick={() => setShowAlertModal(false)}
                  className="flex-1 rounded-md border border-input px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
