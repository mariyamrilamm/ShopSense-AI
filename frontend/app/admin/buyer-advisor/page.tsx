"use client";

import React, { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  Bot, Send, Sparkles, TrendingUp, DollarSign, 
  ShieldCheck, AlertTriangle, ChevronRight, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

const PRESET_QUERIES = [
  "Sales today",
  "Sales yesterday",
  "Sales this week",
  "Sales this month",
  "Top-selling products",
  "Low stock by size",
  "Pending orders",
  "Pending returns and refunds",
  "Coupons used",
  "Active offers",
  "Latest stock-out alerts",
];

export default function AdminOwnerAssistantPage() {
  const [question, setQuestion] = useState("");
  const [festivalContext, setFestivalContext] = useState("");
  const [response, setResponse] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAskAdvisor = async (customQ?: string) => {
    const q = (customQ || question).trim();
    if (!q) return;

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchApi<any>("/admin/buyer-advisor", {
        method: "POST",
        body: JSON.stringify({
          question: q,
          festival_context: festivalContext || undefined,
        }),
      });
      setResponse(res);
      if (!customQ) setQuestion("");
    } catch (err: any) {
      setError(err?.message || "Failed to reach Owner Assistant. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="border-b border-slate-200 pb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold mb-2 border border-emerald-200">
            <Bot className="w-4 h-4 text-emerald-600" />
            <span>Storefront & Procurement Assistant</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
            Owner Assistant
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Data-driven seasonal assortment planning, budget allocation, restock recommendations, and inventory risk modelling.
          </p>
        </div>

        {/* Prompt Input Box */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-wrap gap-2 mb-2">
            {PRESET_QUERIES.map((preset) => (
              <button
                key={preset}
                onClick={() => handleAskAdvisor(preset)}
                className="text-xs px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold transition-all text-left flex items-center gap-1.5 cursor-pointer"
              >
                <span>{preset}</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAdvisor();
            }}
            className="flex items-center gap-3 pt-2"
          >
            <input
              type="text"
              placeholder="Ask the Owner Assistant (e.g. Sales today, Sales on 2026-12-17, Low stock by size)..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 px-4 py-3 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-sm disabled:opacity-50 transition-all flex items-center gap-2 shrink-0 cursor-pointer"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Consult Assistant</span>
            </button>
          </form>
        </div>

        {/* Visible Error Banner */}
        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Response Panel */}
        {response && (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-2xs space-y-6">
            <div>
              <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2 mb-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <span>Owner Assistant Answer</span>
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed font-sans bg-slate-50 p-4 rounded-xl border border-slate-200 whitespace-pre-line">
                {response.answer}
              </p>
            </div>

            {/* Total Budget & Confidence */}
            {(response.total_estimated_budget > 0 || (response.recommended_investments && response.recommended_investments.length > 0)) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-emerald-800">Total Recommended Purchase Budget:</span>
                  <div className="font-sans text-2xl font-bold text-emerald-950">
                    ₹{response.total_estimated_budget?.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Inventory Risk Level:</span>
                  <div className="text-sm font-bold text-slate-900">
                    {response.inventory_risk_assessment}
                  </div>
                </div>
              </div>
            )}

            {/* Recommended Lines Table */}
            {response.recommended_investments?.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Recommended Order Quantities
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-xs">
                      <tr>
                        <th className="py-3 px-4">Category / Item</th>
                        <th className="py-3 px-4">Units</th>
                        <th className="py-3 px-4">Estimated Cost</th>
                        <th className="py-3 px-4">Expected Revenue</th>
                        <th className="py-3 px-4">Risk Level</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {response.recommended_investments.map((inv: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{inv.category}</td>
                          <td className="py-3 px-4 text-slate-800">{inv.recommended_units} units</td>
                          <td className="py-3 px-4 text-slate-800">₹{inv.estimated_cost?.toLocaleString("en-IN")}</td>
                          <td className="py-3 px-4 font-bold text-emerald-700">₹{inv.expected_revenue?.toLocaleString("en-IN")}</td>
                          <td className="py-3 px-4 text-xs font-semibold text-slate-700">{inv.risk_level}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
