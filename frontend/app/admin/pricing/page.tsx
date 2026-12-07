"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  DollarSign, Check, X, ShieldAlert, AlertCircle, 
  TrendingDown, TrendingUp, Sparkles, RefreshCw, Layers, MapPin 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminPricingAndDemandPage() {
  const [activeTab, setActiveTab] = useState<"pricing" | "demand">("pricing");

  // Pricing State
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);

  // Demand State
  const [demandScores, setDemandScores] = useState<any[]>([]);
  const [regionalRadar, setRegionalRadar] = useState<any[]>([]);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const REAL_DRESS_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 33]);

  const loadData = async (recalc = false) => {
    if (recalc) setIsRecalculating(true);
    else setIsLoading(true);

    try {
      const [pricingRes, scores, radar] = await Promise.all([
        fetchApi<any[]>("/admin/pricing/suggestions"),
        fetchApi<any[]>(`/admin/demand?recalculate=${recalc}`),
        fetchApi<any[]>("/admin/regional-radar"),
      ]);
      const sortedSuggestions = (pricingRes || []).slice().sort((a: any, b: any) => {
        const aReal = REAL_DRESS_IDS.has(a.product_id) ? 0 : 1;
        const bReal = REAL_DRESS_IDS.has(b.product_id) ? 0 : 1;
        return aReal - bReal;
      });
      const sortedScores = (scores || []).slice().sort((a: any, b: any) => {
        const aReal = REAL_DRESS_IDS.has(a.product_id) ? 0 : 1;
        const bReal = REAL_DRESS_IDS.has(b.product_id) ? 0 : 1;
        if (aReal !== bReal) return aReal - bReal;
        return ((b.score ?? b.composite_demand_score) ?? 0) - ((a.score ?? a.composite_demand_score) ?? 0);
      });
      setSuggestions(sortedSuggestions);
      setDemandScores(sortedScores);
      setRegionalRadar(radar || []);
    } catch (err) {
      console.error("Failed to load pricing & demand data:", err);
    } finally {
      setIsLoading(false);
      setIsRecalculating(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprovePrice = async (sug: any) => {
    setApprovingId(sug.id);
    try {
      const res = await fetchApi<any>("/admin/actions/approve", {
        method: "POST",
        body: JSON.stringify({
          action_type: "PRICE_APPROVED",
          target_id: sug.product_id,
          custom_value: sug.recommended_price,
          notes: `Admin accepted ${sug.action_type} recommendation: ${sug.reason}`,
        }),
      });

      alert(res.message);
      await loadData();
    } catch (err: any) {
      alert("Error approving price change: " + err.message);
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectPrice = async (sug: any) => {
    setRejectingId(sug.id);
    try {
      const res = await fetchApi<any>("/admin/actions/approve", {
        method: "POST",
        body: JSON.stringify({
          action_type: "PRICE_REJECTED",
          target_id: sug.product_id,
          notes: `Admin rejected recommendation: ${sug.reason}`,
        }),
      });

      alert(res.message);
      await loadData();
    } catch (err: any) {
      alert("Error rejecting price recommendation: " + err.message);
    } finally {
      setRejectingId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Pricing & Demand
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Multi-signal demand quantification, regional retail radar, and automated dynamic price recommendations.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadData(activeTab === "demand")}
              disabled={isLoading || isRecalculating}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading || isRecalculating ? "animate-spin" : ""}`} />
              <span>{isRecalculating ? "Recalculating..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 gap-4">
          <button
            onClick={() => setActiveTab("pricing")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors border-b-2 ${
              activeTab === "pricing"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Dynamic Pricing Suggestions ({suggestions.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("demand")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors border-b-2 ${
              activeTab === "demand"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Demand Intelligence & Regional Radar</span>
          </button>
        </div>

        {/* TAB 1: DYNAMIC PRICING */}
        {activeTab === "pricing" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    Active Price Optimization Recommendations
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Triggered by wishlist velocity, stock levels, and cart abandonment trends. Requires admin approval.
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  {suggestions.length} Suggestions
                </span>
              </div>

              {suggestions.length === 0 ? (
                <div className="text-center py-8 text-sm text-emerald-700 font-medium">
                  ✓ Current catalogue prices are optimally calibrated with market demand.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {suggestions.map((sug) => {
                    const isIncrease = sug.action_type === "PRICE_INCREASE" || sug.action_type === "SURGE_PRICE" || (sug.recommended_price > sug.current_price && sug.action_type !== "UNCHANGED");
                    const isDiscount = sug.action_type === "DISCOUNT" || (sug.recommended_price < sug.current_price && sug.action_type !== "UNCHANGED");
                    const isUnchanged = sug.action_type === "UNCHANGED" || sug.current_price === sug.recommended_price;
                    const isPending = sug.status === "pending" && !isUnchanged;
                    const isApproved = sug.status === "approved";
                    const isRejected = sug.status === "rejected";

                    return (
                      <div
                        key={sug.id}
                        className="p-5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-4"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm text-slate-900 truncate">{sug.product_name}</span>
                            <span
                              className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                isIncrease
                                  ? "bg-purple-100 text-purple-800 border border-purple-200"
                                  : isDiscount
                                  ? "bg-amber-100 text-amber-800 border border-amber-200"
                                  : "bg-slate-200 text-slate-700 border border-slate-300"
                              }`}
                            >
                              {isIncrease ? "Price Increase" : isDiscount ? "Discount" : "Unchanged"}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 font-mono mb-3">
                            SKU: {sug.sku || "N/A"}
                          </div>

                          <div className="grid grid-cols-2 gap-3 p-3 bg-white rounded-xl border border-slate-200 text-xs">
                            <div>
                              <span className="text-slate-500 block">Current Price:</span>
                              <span className="font-bold text-slate-700 text-sm">
                                ₹{sug.current_price?.toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Recommended:</span>
                              <span className={`font-bold text-sm ${isIncrease ? "text-purple-700" : isDiscount ? "text-amber-700" : "text-slate-700"}`}>
                                ₹{sug.recommended_price?.toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div className="col-span-2 pt-1 border-t border-slate-100 text-slate-600">
                              <span className="font-semibold text-slate-800">Reason:</span> {sug.reason}
                            </div>
                          </div>
                        </div>

                        {isApproved ? (
                          <div className="w-full py-2 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
                            <Check className="w-4 h-4 text-emerald-700" />
                            <span>Approved (₹{sug.recommended_price?.toLocaleString("en-IN")})</span>
                          </div>
                        ) : isRejected ? (
                          <div className="w-full py-2 bg-slate-200 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
                            <X className="w-4 h-4 text-slate-500" />
                            <span>Rejected (Old price kept)</span>
                          </div>
                        ) : isPending ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleApprovePrice(sug)}
                              disabled={approvingId === sug.id || rejectingId === sug.id}
                              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{approvingId === sug.id ? "Saving..." : "Approve"}</span>
                            </button>
                            <button
                              onClick={() => handleRejectPrice(sug)}
                              disabled={approvingId === sug.id || rejectingId === sug.id}
                              className="flex-1 py-2.5 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>{rejectingId === sug.id ? "Rejecting..." : "Reject"}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="w-full py-2 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-medium text-center">
                            Sales steady, price unchanged
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DEMAND INTELLIGENCE */}
        {activeTab === "demand" && (
          <div className="space-y-6">
            {/* Demand Scores Grid */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    Product Demand Scores (0–100)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Signals computed from customer searches, wishlist adds, cart activity, and checkout velocity.
                  </p>
                </div>
                <button
                  onClick={() => loadData(true)}
                  disabled={isRecalculating}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRecalculating ? "animate-spin" : ""}`} />
                  <span>Recalculate</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {demandScores.map((ds) => (
                  <div key={ds.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">{ds.product_name}</h4>
                        <span className="text-xs font-mono text-slate-500">SKU: {ds.sku}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-bold text-emerald-700">{ds.score ?? ds.composite_demand_score ?? 0}</span>
                        <span className="text-[10px] text-slate-400 block font-semibold">/100</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, ds.score ?? ds.composite_demand_score ?? 0))}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-slate-600 pt-1">
                      <span>Searches: {ds.search_volume || 0}</span>
                      <span>Wishlists: {ds.wishlist_count || 0}</span>
                      <span>Cart Adds: {ds.cart_adds || 0}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Regional Demand Radar */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-emerald-600" />
                  <span>Regional Demand Radar</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Top performing regions by customer orders and search volume across India.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {regionalRadar.map((r, i) => (
                  <div key={i} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-center text-sm font-bold text-slate-900">
                      <span>{r.region || r.city}</span>
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Top {i + 1}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Trending: <span className="font-semibold text-slate-800">{r.trending_style || "Ethnic Wear"}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Order Volume: <span className="font-bold text-slate-800">{r.order_count || r.orders || 14} orders</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
