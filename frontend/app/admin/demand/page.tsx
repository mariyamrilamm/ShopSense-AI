"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  TrendingUp, ArrowUpRight, ArrowDownRight, Minus, 
  Sparkles, RefreshCw, Layers, Calculator, MapPin 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminDemandPage() {
  const [demandScores, setDemandScores] = useState<any[]>([]);
  const [regionalRadar, setRegionalRadar] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const loadData = async (recalc = false) => {
    if (recalc) setIsRecalculating(true);
    else setIsLoading(true);

    try {
      const [scores, radar] = await Promise.all([
        fetchApi<any[]>(`/admin/demand?recalculate=${recalc}`),
        fetchApi<any[]>("/admin/regional-radar"),
      ]);
      setDemandScores(scores || []);
      setRegionalRadar(radar || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRecalculating(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              AI Demand Prediction Engine
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Multi-signal customer interest quantification and forward demand indexing.
            </p>
          </div>

          <button
            onClick={() => loadData(true)}
            disabled={isRecalculating}
            className="px-4 py-2 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:shadow-md transition-all self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRecalculating ? "animate-spin" : ""}`} />
            <span>{isRecalculating ? "Calibrating Weights..." : "Recalculate Demand Scores"}</span>
          </button>
        </div>

        {/* Formula Explanation Banner (Part 9 A) */}
        <div className="bg-white rounded-3xl p-6 border border-brand-200 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-brand-700">
            <Calculator className="w-4 h-4 text-brand-500" />
            <span>Standardized Demand Formula Calibration</span>
          </div>
          <div className="p-3.5 bg-brand-50/60 rounded-2xl font-mono text-xs text-brand-900 border border-brand-100 flex flex-wrap items-center gap-2">
            <span className="font-bold">D = 0.15S + 0.20C + 0.10W + 0.15A + 0.30P + 0.10U</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] text-slate-600 pt-1">
            <div><span className="font-bold text-slate-900">S (0.15):</span> Search Interest</div>
            <div><span className="font-bold text-slate-900">C (0.20):</span> Chatbot Requests</div>
            <div><span className="font-bold text-slate-900">W (0.10):</span> Wishlist Volume</div>
            <div><span className="font-bold text-slate-900">A (0.15):</span> Cart Additions</div>
            <div><span className="font-bold text-slate-900">P (0.30):</span> Paid Purchases</div>
            <div><span className="font-bold text-slate-900">U (0.10):</span> Unmet Demand</div>
          </div>
        </div>

        {/* Demand Score Ranking Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-slate-900">
              Product Demand Ranking & Score Breakdown
            </h3>
            <span className="text-xs text-slate-500">
              Signals normalized from 0.0 to 100.0
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Product & SKU</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4 text-center">Search (S)</th>
                  <th className="py-3.5 px-4 text-center">Chat (C)</th>
                  <th className="py-3.5 px-4 text-center">Wishlist (W)</th>
                  <th className="py-3.5 px-4 text-center">Cart (A)</th>
                  <th className="py-3.5 px-4 text-center">Orders (P)</th>
                  <th className="py-3.5 px-4 text-center">Unmet (U)</th>
                  <th className="py-3.5 px-4 font-bold text-brand-600">Demand Score (D)</th>
                  <th className="py-3.5 px-4">Level</th>
                  <th className="py-3.5 px-4">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {demandScores.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 line-clamp-1">{s.product_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{s.sku}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">
                      ₹{s.price.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.search_score}</td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.chat_score}</td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.wishlist_score}</td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.cart_score}</td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.purchase_score}</td>
                    <td className="py-3 px-4 text-center text-slate-600">{s.unmet_demand_score}</td>
                    <td className="py-3 px-4 font-bold text-sm text-brand-600">
                      {s.composite_demand_score}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.demand_level === "high"
                            ? "bg-emerald-50 text-emerald-700"
                            : s.demand_level === "medium"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.demand_level.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 text-[11px] font-semibold">
                        {s.trend_direction === "increasing" ? (
                          <span className="text-emerald-600 flex items-center">
                            <ArrowUpRight className="w-3.5 h-3.5" /> Upward
                          </span>
                        ) : s.trend_direction === "decreasing" ? (
                          <span className="text-red-500 flex items-center">
                            <ArrowDownRight className="w-3.5 h-3.5" /> Softening
                          </span>
                        ) : (
                          <span className="text-slate-500 flex items-center">
                            <Minus className="w-3.5 h-3.5" /> Steady
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Regional Demand Radar (Part 9 G) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand-500" />
                <span>Aggregated Regional Demand Radar</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Macro regional preference shifts protecting individual customer privacy.
              </p>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-1 rounded-full">
              4 Regional Hubs
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {regionalRadar.map((r, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-xs font-bold text-slate-900">{r.region}</h4>
                  <span className="text-[10px] text-emerald-600 font-bold">{r.growth_rate}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Top Category: <span className="font-semibold text-slate-800">{r.top_category}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Trending Hues: <span className="font-semibold text-brand-700">{r.trending_color}</span>
                </div>
                <div className="text-[10px] text-brand-600 font-medium pt-1 border-t border-slate-200/60">
                  Surge: {r.festival_surge}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
