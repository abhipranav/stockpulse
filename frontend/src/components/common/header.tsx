"use client";

import Link from "next/link";
import { useAuthStore } from "@/stores/auth";
import { useEffect, useState } from "react";
import {
  TrendingUp,
  Eye,
  Bell,
  LogIn,
  LogOut,
  Menu,
  X,
} from "lucide-react";

export function Header() {
  const { user, logout, hydrate, hydrated } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="container mx-auto flex h-14 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <TrendingUp className="h-5 w-5 text-primary" />
          StockPulse
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6">
          <Link
            href="/stocks?exchange=US"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            US Stocks
          </Link>
          <Link
            href="/stocks?exchange=NSE"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            India
          </Link>
          {hydrated && user && (
            <>
              <Link
                href="/watchlist"
                className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <Eye className="h-4 w-4" />
                Watchlist
              </Link>
              <Link
                href="/alerts"
                className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <Bell className="h-4 w-4" />
                Alerts
              </Link>
            </>
          )}
          {hydrated && user ? (
            <button
              onClick={logout}
              className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          ) : (
            <Link
              href="/auth/login"
              className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <LogIn className="h-4 w-4" />
              Login
            </Link>
          )}
        </nav>

        {/* Mobile toggle */}
        <button
          className="md:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="border-t md:hidden">
          <nav className="container mx-auto flex flex-col gap-2 px-4 py-3">
            <Link
              href="/stocks?exchange=US"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-medium py-1"
            >
              US Stocks
            </Link>
            <Link
              href="/stocks?exchange=NSE"
              onClick={() => setMobileOpen(false)}
              className="text-sm font-medium py-1"
            >
              India
            </Link>
            {user && (
              <>
                <Link
                  href="/watchlist"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium py-1"
                >
                  Watchlist
                </Link>
                <Link
                  href="/alerts"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium py-1"
                >
                  Alerts
                </Link>
              </>
            )}
            {user ? (
              <button
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                }}
                className="text-sm font-medium py-1 text-left"
              >
                Logout
              </button>
            ) : (
              <Link
                href="/auth/login"
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium py-1"
              >
                Login
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
