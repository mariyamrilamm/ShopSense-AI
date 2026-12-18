"use client";

import React, { useState, useEffect } from "react";
import Link from "next/navigation";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, ShoppingBag, Boxes, TrendingUp, 
  DollarSign, Bot, ArrowLeft, Shield, Sparkles, MessageSquare,
  Lock, KeyRound, LogOut, AlertCircle, CheckCircle2, Eye, EyeOff,
  PackageCheck, RotateCcw, Receipt, Heart, Tag, Bell, BarChart3, Check, RefreshCw, Calendar
} from "lucide-react";
import {
  fetchApi, getAuthToken, setAdminAuthenticated, clearAdminAuthenticated,
  setAuthToken, clearAuthToken
} from "@/lib/api";

interface AdminLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { name: "Overview", href: "/admin", icon: LayoutDashboard },
  { name: "Orders", href: "/admin/orders", icon: PackageCheck },
  { name: "Sales Invoices", href: "/admin/invoices", icon: Receipt },
  { name: "Sales Report", href: "/admin/reports", icon: Calendar },
  { name: "Offers & Coupons", href: "/admin/offers", icon: Tag },
  { name: "Returns & Replacements", href: "/admin/returns", icon: RotateCcw },
  { name: "Products & Stock", href: "/admin/products", icon: ShoppingBag },
  { name: "Carts and Wishlists", href: "/admin/carts-wishlists", icon: Heart },
  { name: "Pricing & Demand", href: "/admin/pricing", icon: TrendingUp },
  { name: "Negotiations", href: "/admin/negotiations", icon: DollarSign },
  { name: "Feedback Report", href: "/admin/feedback", icon: BarChart3 },
  { name: "Owner Assistant", href: "/admin/buyer-advisor", icon: Bot },
  { name: "Customer Chats", href: "/admin/chats", icon: MessageSquare },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [passwordInput, setPasswordInput] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [systemHealth, setSystemHealth] = useState<{ backend: boolean; gemini: boolean }>({
    backend: true,
    gemini: true,
  });
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifPanel, setShowNotifPanel] = useState<boolean>(false);
  const [isCheckingStockout, setIsCheckingStockout] = useState<boolean>(false);
  const [stockoutPopup, setStockoutPopup] = useState<string | null>(null);

  const loadNotifications = async (runCheck = false) => {
    try {
      const res = await fetchApi<{
        unread_count: number;
        check_stats?: { new_alerts_created?: number };
        notifications: any[];
      }>(`/admin/notifications${runCheck ? "?run_check=true" : ""}`);
      setNotifications(res?.notifications || []);
      const uCount = res?.unread_count || 0;
      setUnreadCount(uCount);
      if (uCount > 0 && (runCheck || (res?.check_stats?.new_alerts_created || 0) > 0)) {
        setStockoutPopup(`${uCount} low-stock / stock-out alert(s) need attention.`);
      }
    } catch {
      // Ignore if not authenticated yet
    }
  };

  const handleRunCheckNow = async () => {
    setIsCheckingStockout(true);
    try {
      const res = await fetchApi<{
        unread_count: number;
        new_alerts_created: number;
        notifications: any[];
      }>("/admin/notifications/check", { method: "POST" });
      setNotifications(res?.notifications || []);
      setUnreadCount(res?.unread_count || 0);
      setStockoutPopup(
        res?.new_alerts_created > 0
          ? `${res.new_alerts_created} new stock-out alert(s) created (${res.unread_count} unread).`
          : `Stock check complete — ${res?.unread_count || 0} unread alert(s).`
      );
    } catch {
      // Ignore
    } finally {
      setIsCheckingStockout(false);
    }
  };

  const handleMarkNotifRead = async (id: number) => {
    try {
      await fetchApi(`/admin/notifications/${id}/read`, { method: "PATCH" });
      await loadNotifications(false);
    } catch {}
  };

  const handleMarkAllRead = async () => {
    try {
      await fetchApi("/admin/notifications/mark-all-read", { method: "POST" });
      setStockoutPopup(null);
      await loadNotifications(false);
    } catch {}
  };

  // Check session storage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const authFlag = sessionStorage.getItem("shopsense_admin_authenticated");
      sessionStorage.removeItem("shopsense_admin_password");
      if (authFlag === "true" && getAuthToken()) {
        setIsAuthenticated(true);
        loadNotifications(true);
      }
      setIsCheckingSession(false);
    }

    // Real system status check
    fetchApi<{ backend: string; gemini_ready: boolean }>("/health")
      .then((data) => {
        setSystemHealth({
          backend: data?.backend === "online",
          gemini: Boolean(data?.gemini_ready),
        });
      })
      .catch(() => {
        setSystemHealth({ backend: false, gemini: false });
      });
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) {
      setErrorMessage("Please enter the password");
      return;
    }

    setIsVerifying(true);
    setErrorMessage("");

    try {
      const res = await fetchApi<{ access_token: string; status: string }>("/auth/admin-verify", {
        method: "POST",
        body: JSON.stringify({ password: passwordInput.trim() }),
      });

      if (res && res.access_token) {
        setAdminAuthenticated();
        setAuthToken(res.access_token);
        setIsAuthenticated(true);
        loadNotifications(true);
        setErrorMessage("");
        setPasswordInput("");
      } else {
        setErrorMessage("Wrong password");
      }
    } catch (err: any) {
      setErrorMessage("Wrong password");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLogout = () => {
    clearAdminAuthenticated();
    clearAuthToken();
    setIsAuthenticated(false);
    setPasswordInput("");
    setErrorMessage("");
  };

  // Prevent flash while checking sessionStorage
  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // --- ADMIN PASSWORD SCREEN (PART 1) ---
  // When /admin is opened without session auth, show ONLY a simple password screen (NO email field)
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-4 font-sans text-slate-100">
        <div className="w-full max-w-md">
          {/* Brand header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-xl shadow-emerald-500/20 mb-3">
              <Lock className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-serif font-bold text-white tracking-tight">ShopSense AI</h1>
            <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold mt-1">
              Admin Portal
            </p>
          </div>

          {/* Password Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-7 shadow-2xl backdrop-blur-xl">
            <div className="mb-6 text-center">
              <h2 className="text-lg font-semibold text-white">Admin Access</h2>
              <p className="text-xs text-slate-400 mt-1">
                Enter your admin password to view and manage retail operations.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Enter admin password"
                    autoFocus
                    className="w-full px-4 py-3 bg-slate-950/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 pr-11 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Exact Error Message for wrong password */}
              {errorMessage && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold animate-shake">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-semibold rounded-xl text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isVerifying ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Enter Dashboard</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800 text-center">
              <a
                href="/"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 transition-colors font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Storefront</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- AUTHENTICATED ADMIN DASHBOARD ---
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 selection:bg-brand-200">
      {/* Top Admin Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-6 py-3 flex items-center justify-between shadow-2xs print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <div className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
              <span>ShopSense AI</span>
              <span className="text-[10px] font-sans bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">
                RETAIL INTELLIGENCE
              </span>
            </div>
            <div className="text-[10px] text-slate-500">
              Admin Control & Analytics Dashboard
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Proactive Stock-Out Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifPanel((p) => !p)}
              className="relative p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Stock-out alerts"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifPanel && (
              <div className="absolute right-0 top-11 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Stock-Out Alerts ({unreadCount} unread)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isCheckingStockout}
                      onClick={handleRunCheckNow}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isCheckingStockout ? "animate-spin" : ""}`} />
                      <span>Run check now</span>
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-semibold cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No stock-out alerts right now.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`p-3 text-xs space-y-1 ${n.is_read ? "bg-white opacity-65" : "bg-amber-50/50"}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-slate-900">
                            {n.product_name} ({n.size})
                          </div>
                          {!n.is_read && (
                            <button
                              type="button"
                              onClick={() => handleMarkNotifRead(n.id)}
                              className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                            >
                              <Check className="w-3 h-3" /> Mark read
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Stock: <strong>{n.current_stock}</strong> • Avg/day: <strong>{n.avg_daily_sales}</strong>
                          {n.days_to_stockout !== null ? ` • Est. ${n.days_to_stockout}d left` : ""}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700">
                          Suggested restock: +{n.suggested_restock_qty} units
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <a
            href="/"
            className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Storefront</span>
          </a>

          <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
            <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
              A
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold text-slate-800">Administrator</div>
              <div className="text-[10px] text-slate-400">Authenticated</div>
            </div>
            <button
              onClick={handleLogout}
              title="Lock Admin Session"
              className="ml-2 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Proactive Stock-Out Popup Toast */}
      {stockoutPopup && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-amber-400/40 flex items-start gap-3 print:hidden">
          <Bell className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1 flex-1">
            <div className="font-bold text-amber-300">Proactive Stock Alert</div>
            <div>{stockoutPopup}</div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowNotifPanel(true);
                  setStockoutPopup(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer"
              >
                View alerts
              </button>
              <button
                type="button"
                onClick={() => setStockoutPopup(null)}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[11px] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container with Sidebar */}
      <div className="flex-1 flex max-w-[1720px] w-full mx-auto">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 p-4 space-y-1.5 shrink-0 hidden md:block print:hidden">
          <div className="px-3 py-2 text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Retail Operations
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <a
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{item.name}</span>
              </a>
            );
          })}

          <div className="pt-6 px-3">
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-left space-y-2.5 shadow-2xs">
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                System Status
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Backend Server</span>
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <span className={`w-2 h-2 rounded-full ${systemHealth.backend ? "bg-emerald-500" : "bg-rose-500"}`} />
                    {systemHealth.backend ? "Online (8000)" : "Offline"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Gemini AI Key</span>
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <span className={`w-2 h-2 rounded-full ${systemHealth.gemini ? "bg-emerald-500" : "bg-amber-500"}`} />
                    {systemHealth.gemini ? "Active" : "Not Set"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-6 sm:p-8 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
