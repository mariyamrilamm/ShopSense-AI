"use client";

import React, { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  Bot, Send, Sparkles, TrendingUp, DollarSign, 
  ShieldCheck, AlertTriangle, ChevronRight, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

const PRESET_QUERIES = [
  "What should I purchase for next month's collection?",
  "Which dresses should I restock?",
  "Which colours have increasing demand?",
  "How much stock should I purchase for Diwali?",
  "Which products are not selling?",
];

export default function AdminBuyerAdvisorPage() {
  const [question, setQuestion] = useState("");
  const [festivalContext, setFestivalContext] = useState("");
  const [response, setResponse] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAskAdvisor = async (customQ?: string) => {
    const q = (customQ || question).trim();
    if (!q) return;

    setIsLoading(true);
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
      alert("Advisor consultation failed: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="border-b border-slate-200 pb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold mb-2">
            <Bot className="w-4 h-4 text-brand-500" />
            <span>AI Procurement & Merchandising Assistant</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
            AI Buyer Advisor
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Data-driven seasonal assortment planning, budget allocation, and inventory risk modelling.
          </p>
        </div>

        {/* Advisor Prompt Input Box */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-brand-200 shadow-soft space-y-4">
          <div className="flex flex-wrap gap-2 mb-2">
            {PRESET_QUERIES.map((preset) => (
              <button
                key={preset}
                onClick={() => handleAskAdvisor(preset)}
                className="text-xs px-3 py-1.5 rounded-full border border-brand-200 bg-brand-50/50 hover:bg-brand-100 text-brand-800 font-medium transition-all text-left flex items-center gap-1.5"
              >
                <span>{preset}</span>
                <ChevronRight className="w-3 h-3 text-brand-500" />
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
              placeholder="Ask the AI Buyer Advisor (e.g. Which fabrics and silhouettes should we prioritize for Diwali?)..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 px-4 py-3 text-xs sm:text-sm rounded-2xl border border-slate-200 bg-slate-50/50 focus:ring-2 focus:ring-brand-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="px-6 py-3 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-2xl text-xs font-bold uppercase tracking-wider hover:shadow-md disabled:opacity-50 transition-all flex items-center gap-2 shrink-0"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{isLoading ? "Consulting..." : "Consult Advisor"}</span>
            </button>
          </form>
        </div>

        {/* Advisor Response Area */}
        {response && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft space-y-6">
            {/* Executive Synthesis */}
            <div className="space-y-2 border-b border-slate-100 pb-5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-brand-600">
                Merchandising Recommendation & Analysis
              </span>
              <p className="text-sm sm:text-base text-slate-800 font-medium leading-relaxed">
                {response.answer}
              </p>
            </div>

            {/* Budget & Risk Assessment Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-brand-50/60 border border-brand-200">
                <span className="text-xs text-slate-500 font-medium block">
                  Recommended Procurement Budget:
                </span>
                <span className="font-sans text-2xl font-bold text-slate-900 mt-1 block">
                  ₹{response.total_estimated_budget.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-brand-700 font-medium mt-1 block">
                  Estimated based on 30-day projected sell-through
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 font-medium block">
                  Inventory Risk Assessment:
                </span>
                <span className="text-sm font-bold text-slate-800 mt-1 block">
                  {response.inventory_risk_assessment}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Calculated using return rates and lead time elasticity
                </span>
              </div>
            </div>

            {/* Investment Breakdown Table */}
            {response.recommended_investments && response.recommended_investments.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-serif text-sm font-bold text-slate-900">
                  Targeted Category Investments & Forecasts
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Category / Item</th>
                        <th className="py-3 px-4">Suggested Units</th>
                        <th className="py-3 px-4">Estimated Investment</th>
                        <th className="py-3 px-4">Expected Revenue</th>
                        <th className="py-3 px-4">Risk Level</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {response.recommended_investments.map((inv: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 font-bold text-slate-900">{inv.category}</td>
                          <td className="py-3 px-4 font-medium text-slate-700">
                            {inv.recommended_units} units
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-800">
                            ₹{inv.estimated_cost.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 font-bold text-emerald-600">
                            ₹{inv.expected_revenue.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{inv.risk_level}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Growth Opportunities */}
            {response.growth_opportunities && (
              <div className="pt-2">
                <span className="text-xs font-bold text-slate-800 block mb-2">
                  Actionable Growth Opportunities:
                </span>
                <div className="space-y-1.5">
                  {response.growth_opportunities.map((opp: string, idx: number) => (
                    <div key={idx} className="text-xs text-slate-600 flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                      <span>{opp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
