"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  DollarSign, Check, X, ShieldAlert, AlertCircle, 
  TrendingDown, TrendingUp, Sparkles, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminPricingPage() {
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<any[]>("/admin/pricing/suggestions");
      setSuggestions(res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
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

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Dynamic Pricing Intelligence
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Margin-protected discount recommendations, inventory clearance triggers, and price protection.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>20% Minimum Margin Protection Active</span>
            </span>
          </div>
        </div>

        {/* Safeguard Notice */}
        <div className="p-4 bg-brand-50/50 rounded-2xl border border-brand-200 text-xs text-brand-900 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-brand-500 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold">Automated Guardrails Notice:</span>
            <p className="text-slate-600 leading-relaxed">
              ShopSense AI never updates live retail prices automatically. All pricing recommendations require explicit administrator approval to safeguard supplier margins and brand equity.
            </p>
          </div>
        </div>

        {/* Recommendations List */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-slate-900">
              Pricing Action Queue
            </h3>
            <span className="text-xs text-slate-500">
              {suggestions.length} Catalog Garments Analyzed
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {suggestions.map((sug) => {
              const hasChange = sug.recommended_price !== sug.current_price;
              return (
                <div key={sug.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2">
                      <h4 className="font-serif text-sm font-bold text-slate-900">
                        {sug.product_name}
                      </h4>
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          sug.action_type === "clearance"
                            ? "bg-red-100 text-red-700"
                            : sug.action_type === "discount"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {sug.action_type}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {sug.reason}
                    </p>

                    <div className="text-[11px] text-slate-400">
                      Expected margin impact:{" "}
                      <span className={sug.expected_margin_impact < 0 ? "text-amber-600 font-semibold" : "text-emerald-600 font-semibold"}>
                        {sug.expected_margin_impact}%
                      </span>
                    </div>
                  </div>

                  {/* Price Comparison & Action */}
                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <div className="text-xs text-slate-400 line-through">
                        Current: ₹{sug.current_price.toLocaleString("en-IN")}
                      </div>
                      <div className="text-base font-bold text-slate-900 font-sans">
                        Rec: ₹{sug.recommended_price.toLocaleString("en-IN")}
                      </div>
                      {sug.suggested_discount_percent > 0 && (
                        <span className="text-[10px] text-brand-600 font-bold">
                          {Math.round(sug.suggested_discount_percent)}% Discount
                        </span>
                      )}
                    </div>

                    {hasChange ? (
                      <button
                        onClick={() => handleApprovePrice(sug)}
                        disabled={approvingId === sug.id}
                        className="px-4 py-2 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-xl text-xs font-semibold hover:shadow-md transition-all flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{approvingId === sug.id ? "Approving..." : "Approve Price"}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 px-3 py-1.5 bg-slate-100 rounded-xl font-medium">
                        Price Optimal
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
