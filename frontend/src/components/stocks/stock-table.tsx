"use client";

import { useEffect, useState } from "react";
import { apiFetch, formatNumber, formatPercent } from "@/lib/utils";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Search } from "lucide-react";

interface StockWithQuote {
  id: number;
  symbol: string;
  name: string;
  exchange: string;
  sector: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  volume: number | null;
  market_cap: number | null;
}

export function StockTable() {
  const searchParams = useSearchParams();
  const exchange = searchParams.get("exchange") || "US";
  const [stocks, setStocks] = useState<StockWithQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setLoading(true);
    apiFetch<{
      stocks: StockWithQuote[];
      pagination: { total_pages: number };
    }>(
      `/api/stocks?exchange=${exchange}&page=${page}&page_size=50&search=${search}`
    )
      .then((data) => {
        setStocks(data.stocks);
        setTotalPages(data.pagination.total_pages);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [exchange, page, search]);

  return (
    <div>
      {/* Search */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by symbol or name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-md border border-input bg-background px-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setPage(1); }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              exchange === "US"
                ? "bg-primary text-primary-foreground"
                : "border border-input hover:bg-accent"
            }`}
          >
            🇺🇸 US
          </button>
          <button
            onClick={() => { setPage(1); }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              exchange === "NSE"
                ? "bg-primary text-primary-foreground"
                : "border border-input hover:bg-accent"
            }`}
          >
            🇮🇳 India
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading stocks...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-3 pr-4 font-medium">Symbol</th>
                <th className="py-3 pr-4 font-medium">Name</th>
                <th className="py-3 pr-4 font-medium text-right">Price</th>
                <th className="py-3 pr-4 font-medium text-right">Change</th>
                <th className="py-3 pr-4 font-medium text-right">Change %</th>
                <th className="py-3 pr-4 font-medium text-right">Volume</th>
                <th className="py-3 font-medium text-right">Market Cap</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock) => (
                <tr
                  key={stock.symbol}
                  className="border-b hover:bg-muted/50 transition-colors"
                >
                  <td className="py-3 pr-4">
                    <Link
                      href={`/stocks/${stock.symbol}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {stock.symbol}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground">
                    {stock.name}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono">
                    {stock.price != null ? `$${stock.price.toFixed(2)}` : "—"}
                  </td>
                  <td
                    className={`py-3 pr-4 text-right font-mono ${
                      stock.change != null && stock.change >= 0
                        ? "text-emerald-500"
                        : "text-red-500"
                    }`}
                  >
                    {stock.change != null
                      ? `${stock.change >= 0 ? "+" : ""}${stock.change.toFixed(2)}`
                      : "—"}
                  </td>
                  <td
                    className={`py-3 pr-4 text-right font-mono ${
                      stock.changePercent != null && stock.changePercent >= 0
                        ? "text-emerald-500"
                        : "text-red-500"
                    }`}
                  >
                    {formatPercent(stock.changePercent)}
                  </td>
                  <td className="py-3 pr-4 text-right text-muted-foreground">
                    {stock.volume?.toLocaleString() ?? "—"}
                  </td>
                  <td className="py-3 text-right text-muted-foreground">
                    {formatNumber(stock.market_cap)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="flex items-center text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
