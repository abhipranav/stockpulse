"use client";

import { useEffect, useState } from "react";
import { apiFetch, formatPercent } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, Trash2 } from "lucide-react";

interface WatchlistItem {
  id: number;
  symbol: string;
  name: string;
  exchange: string;
  sector: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  added_at: string;
}

export default function WatchlistPage() {
  const { token, hydrate, hydrated } = useAuthStore();
  const router = useRouter();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hydrated && !token) {
      router.push("/auth/login");
      return;
    }
    if (token) {
      apiFetch<{ watchlist: WatchlistItem[] }>("/api/watchlist")
        .then((d) => setItems(d.watchlist))
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [token, hydrated, router]);

  const removeItem = async (symbol: string) => {
    await apiFetch(`/api/watchlist/${symbol}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.symbol !== symbol));
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        Loading watchlist...
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-2 mb-6">
        <Eye className="h-6 w-6 text-primary" />
        <h1 className="text-3xl font-bold">My Watchlist</h1>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">
            Your watchlist is empty. Add stocks from their detail pages.
          </p>
          <Link
            href="/stocks"
            className="text-primary hover:underline"
          >
            Browse stocks →
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-3 pr-4 font-medium">Symbol</th>
                <th className="py-3 pr-4 font-medium">Name</th>
                <th className="py-3 pr-4 font-medium text-right">Price</th>
                <th className="py-3 pr-4 font-medium text-right">Change %</th>
                <th className="py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.symbol} className="border-b hover:bg-muted/50">
                  <td className="py-3 pr-4">
                    <Link
                      href={`/stocks/${item.symbol}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {item.symbol}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground">
                    {item.name}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono">
                    {item.price != null ? `$${item.price.toFixed(2)}` : "—"}
                  </td>
                  <td
                    className={`py-3 pr-4 text-right font-mono ${
                      item.changePercent != null && item.changePercent >= 0
                        ? "text-emerald-500"
                        : "text-red-500"
                    }`}
                  >
                    {formatPercent(item.changePercent)}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => removeItem(item.symbol)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
