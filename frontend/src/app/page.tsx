import Link from "next/link";
import { TrendingUp, Search } from "lucide-react";

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero */}
      <section className="flex flex-col items-center text-center py-20">
        <h1 className="text-5xl font-bold tracking-tight">
          Track <span className="text-primary">US & Indian</span> Stocks
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Live prices, interactive charts, fundamentals, watchlists, and price
          alerts — all for free. Covering S&P 100 and the full Indian market.
        </p>
        <div className="mt-8 flex gap-4">
          <Link
            href="/stocks?exchange=US"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground hover:bg-primary/90"
          >
            <TrendingUp className="h-5 w-5" />
            US Stocks
          </Link>
          <Link
            href="/stocks?exchange=NSE"
            className="inline-flex items-center gap-2 rounded-lg border border-primary px-6 py-3 font-medium text-primary hover:bg-accent"
          >
            <Search className="h-5 w-5" />
            Indian Market
          </Link>
        </div>
      </section>

      {/* Market overview cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 py-12">
        <Link
          href="/stocks?exchange=US"
          className="group rounded-lg border bg-card p-8 transition-all hover:shadow-lg hover:border-primary/50"
        >
          <h2 className="text-2xl font-bold">🇺🇸 S&P 100</h2>
          <p className="mt-2 text-muted-foreground">
            Top 100 US companies by market cap — Apple, Microsoft, NVIDIA, and
            more.
          </p>
          <span className="mt-4 inline-flex text-sm font-medium text-primary group-hover:underline">
            View all →
          </span>
        </Link>
        <Link
          href="/stocks?exchange=NSE"
          className="group rounded-lg border bg-card p-8 transition-all hover:shadow-lg hover:border-primary/50"
        >
          <h2 className="text-2xl font-bold">🇮🇳 NSE Stocks</h2>
          <p className="mt-2 text-muted-foreground">
            Full Indian stock market — Reliance, TCS, Infosys, HDFC Bank, and
            2000+ more.
          </p>
          <span className="mt-4 inline-flex text-sm font-medium text-primary group-hover:underline">
            View all →
          </span>
        </Link>
      </section>

      {/* Features */}
      <section className="py-12">
        <h2 className="text-3xl font-bold text-center mb-8">Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: "Live Prices & Charts",
              desc: "Real-time quotes with interactive TradingView charts. 1M to 5Y time ranges.",
            },
            {
              title: "Watchlists & Alerts",
              desc: "Track your favorite stocks. Set price alerts and get notified instantly.",
            },
            {
              title: "Fundamentals",
              desc: "P/E, ROE, debt/equity, margins, and more. Updated weekly from SEC filings.",
            },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border bg-card p-6">
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
