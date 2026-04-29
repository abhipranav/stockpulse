"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth";
import { useRouter } from "next/navigation";
import { Bell, Trash2, Plus } from "lucide-react";

interface AlertItem {
  id: number;
  symbol: string;
  name: string;
  target_price: number;
  condition: string;
  is_triggered: number;
  created_at: string;
  triggered_at: string | null;
}

interface NotificationItem {
  id: number;
  message: string;
  is_read: number;
  created_at: string;
  symbol: string;
  target_price: number;
  condition: string;
}

export default function AlertsPage() {
  const { token, hydrate, hydrated } = useAuthStore();
  const router = useRouter();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"alerts" | "notifications">("alerts");

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hydrated && !token) {
      router.push("/auth/login");
      return;
    }
    if (token) {
      Promise.all([
        apiFetch<{ alerts: AlertItem[] }>("/api/alerts"),
        apiFetch<{ notifications: NotificationItem[]; unread: number }>(
          "/api/alerts/notifications"
        ),
      ])
        .then(([alertsData, notifData]) => {
          setAlerts(alertsData.alerts);
          setNotifications(notifData.notifications);
          setUnread(notifData.unread);
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [token, hydrated, router]);

  const deleteAlert = async (id: number) => {
    await apiFetch(`/api/alerts/${id}`, { method: "DELETE" });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const markAllRead = async () => {
    await apiFetch("/api/alerts/notifications/read", { method: "PUT" });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    setUnread(0);
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        Loading alerts...
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-2 mb-6">
        <Bell className="h-6 w-6 text-primary" />
        <h1 className="text-3xl font-bold">Price Alerts</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab("alerts")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            tab === "alerts"
              ? "bg-primary text-primary-foreground"
              : "border border-input hover:bg-accent"
          }`}
        >
          My Alerts ({alerts.length})
        </button>
        <button
          onClick={() => setTab("notifications")}
          className={`rounded-md px-4 py-2 text-sm font-medium ${
            tab === "notifications"
              ? "bg-primary text-primary-foreground"
              : "border border-input hover:bg-accent"
          }`}
        >
          Notifications {unread > 0 && `(${unread})`}
        </button>
      </div>

      {tab === "alerts" && (
        <div>
          {alerts.length === 0 ? (
            <p className="text-muted-foreground">
              No alerts set. Create one from a stock detail page.
            </p>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-4 flex items-center justify-between ${
                    alert.is_triggered ? "bg-muted/50" : "bg-card"
                  }`}
                >
                  <div>
                    <div className="font-medium">
                      {alert.symbol} — {alert.condition === "above" ? "↑" : "↓"} $
                      {alert.target_price.toFixed(2)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Created {new Date(alert.created_at).toLocaleDateString()}
                      {alert.is_triggered && alert.triggered_at && (
                        <span className="text-emerald-500 ml-2">
                          • Triggered {new Date(alert.triggered_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteAlert(alert.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "notifications" && (
        <div>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="text-sm text-primary hover:underline mb-4"
            >
              Mark all as read
            </button>
          )}
          {notifications.length === 0 ? (
            <p className="text-muted-foreground">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`rounded-lg border p-4 ${
                    notif.is_read ? "bg-card" : "bg-primary/5 border-primary/30"
                  }`}
                >
                  <div className="font-medium">{notif.message}</div>
                  <div className="text-sm text-muted-foreground mt-1">
                    {new Date(notif.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
