import { Suspense } from "react";
import type { Metadata } from "next";
import { StockTable } from "@/components/stocks/stock-table";

export const metadata: Metadata = {
  title: "Stocks — StockPulse",
  description: "Browse US Top 100 and Indian stock market prices.",
};

export default function StocksPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Stocks</h1>
      <Suspense fallback={<div className="text-center py-12">Loading...</div>}>
        <StockTable />
      </Suspense>
    </div>
  );
}
