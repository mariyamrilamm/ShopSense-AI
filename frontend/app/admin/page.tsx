"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  TrendingUp, ShoppingBag, DollarSign, Users, AlertTriangle, 
  Sparkles, PackageCheck, ArrowUpRight, ArrowDownRight, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminOverviewPage() {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<any>("/admin/analytics");
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (isLoading || !data) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
          <span className="text-xs text-slate-500 font-medium">Aggregating store signals & neural forecasts...</span>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Retail Intelligence Dashboard
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Multi-channel performance, real-time demand scoring & inventory health
            </p>
          </div>
          <button
            onClick={loadAnalytics}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs self-start"
          >
            <RefreshCw className="w-3.5 h-3.5 text-brand-500" />
            <span>Refresh Intelligence</span>
          </button>
        </div>

        {/* Top Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Sales */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Total Store Revenue</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="font-sans text-2xl font-bold text-slate-900">
              ₹{data.total_sales.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-2">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+24.8% vs last month</span>
            </div>
          </div>

          {/* Orders */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Total Orders</span>
              <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
            </div>
            <div className="font-sans text-2xl font-bold text-slate-900">
              {data.total_orders}
            </div>
            <div className="text-[11px] text-brand-600 font-semibold flex items-center gap-1 mt-2">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>96.4% fulfilment rate</span>
            </div>
          </div>

          {/* Active Products */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Catalog Products</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <PackageCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="font-sans text-2xl font-bold text-slate-900">
              {data.total_products}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-2">
              Across 9 Fashion Categories
            </div>
          </div>

          {/* Stock Alerts */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-medium">Inventory Alerts</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-sans text-2xl font-bold text-amber-600">
                {data.low_stock_count}
              </span>
              <span className="text-xs text-slate-500">Low Stock items</span>
            </div>
            <div className="text-[11px] text-red-500 font-semibold mt-2">
              {data.out_of_stock_count} out-of-stock variants
            </div>
          </div>
        </div>

        {/* Charts Section: Actual Sales vs AI Predictions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Chart: Actual vs Predicted */}
          <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-serif text-base font-bold text-slate-900">
                  Actual Sales Data vs. AI Predictive Forecast
                </h3>
                <p className="text-[11px] text-slate-500">
                  Demonstrating model calibration across 6-month historical windows
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-brand-500" />
                  <span>Actual Store Sales</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-slate-300" />
                  <span>AI Predicted Model</span>
                </div>
              </div>
            </div>

            {/* Visual Bar Graph */}
            <div className="pt-6 space-y-6">
              {data.sales_vs_predicted?.map((item: any) => {
                const maxVal = 450000;
                const actPct = Math.round((item.actual_sales / maxVal) * 100);
                const predPct = Math.round((item.predicted_sales / maxVal) * 100);
                return (
                  <div key={item.month} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>{item.month} 2026</span>
                      <div className="flex items-center gap-3">
                        <span className="text-brand-600 font-bold">
                          Actual: ₹{item.actual_sales.toLocaleString("en-IN")}
                        </span>
                        <span className="text-slate-400 font-normal">
                          Pred: ₹{item.predicted_sales.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {item.variance_percent > 0 ? `+${item.variance_percent}%` : `${item.variance_percent}%`}
                        </span>
                      </div>
                    </div>
                    {/* Double Bar */}
                    <div className="space-y-1">
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-brand-500 to-brand-600 rounded-full transition-all duration-500"
                          style={{ width: `${actPct}%` }}
                        />
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-400 rounded-full opacity-60 transition-all duration-500"
                          style={{ width: `${predPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 text-[11px] text-slate-400 text-right">
              * AI predictions generated via Scikit-Learn linear regression and search interest weights.
            </div>
          </div>

          {/* Right Column: Trending Categories & Demand */}
          <div className="lg:col-span-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-serif text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              Fast-Growing Categories
            </h3>
            <div className="space-y-4">
              {data.trending_categories?.map((cat: any) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-800">
                    <span>{cat.category}</span>
                    <span className="text-brand-600 font-bold">{cat.growth}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-brand-500 h-full rounded-full"
                      style={{ width: `${cat.share * 2}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="p-3 bg-brand-50 rounded-2xl border border-brand-100 text-xs text-brand-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                  <span>Unmet Demand Opportunity</span>
                </div>
                <p className="text-[11px] text-brand-700 leading-snug">
                  Customer queries for "Baby Pink Kurtas under ₹2,000" exceeded current stock by 32 units this week.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Row: Best Sellers & Slow Moving Stock Rescue */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Best Sellers */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-serif text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              Top Best-Selling Products
            </h3>
            <div className="divide-y divide-slate-100">
              {data.best_sellers?.map((prod: any) => (
                <div key={prod.id} className="py-3 flex items-center justify-between">
                  <div>
                    <h5 className="text-xs font-bold text-slate-900">{prod.name}</h5>
                    <span className="text-[10px] text-slate-400">
                      SKU: {prod.sku} | {prod.category}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">
                      ₹{prod.revenue.toLocaleString("en-IN")}
                    </div>
                    <span className="text-[10px] text-emerald-600 font-medium">
                      {prod.units_sold} units sold
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Unsold Stock Rescue (Part 9 F) */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Unsold Stock Rescue & Campaigns
              </h3>
              <span className="text-[10px] bg-brand-50 text-brand-700 font-bold px-2 py-0.5 rounded-full">
                AI Suggestion
              </span>
            </div>
            <div className="space-y-3">
              {data.slow_moving?.map((item: any, idx: number) => (
                <div key={idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex justify-between items-center text-xs font-bold text-slate-900">
                    <span>{item.product_name}</span>
                    <span className="text-amber-600 font-normal text-[11px]">
                      {item.stock_on_hand} in stock / {item.units_sold_30d} sold 30d
                    </span>
                  </div>
                  <div className="text-[11px] text-brand-700 font-medium">
                    {item.suggested_bundle}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Recommended action: {item.recommended_action}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
