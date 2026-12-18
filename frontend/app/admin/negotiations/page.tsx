"use client";

import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { DollarSign, RefreshCw } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { formatISTDateTime } from "@/lib/time";

interface NegotiationRow {
  id: number;
  session_id: string | null;
  customer_id: number | null;
  customer_name: string;
  product_id: number | null;
  product_name: string | null;
  asked_price: number | null;
  offered_price: number | null;
  discount_percent: number | null;
  discount_amount: number | null;
  coupon_code: string | null;
  status: string;
  created_at: string | null;
}

export default function AdminNegotiationsPage() {
  const [rows, setRows] = useState<NegotiationRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNegotiations = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchApi<{ negotiations: NegotiationRow[] }>("/admin/negotiations");
      setRows(res?.negotiations || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load negotiations.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNegotiations();
  }, []);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2.5">
              <DollarSign className="w-7 h-7 text-emerald-600" />
              <span>Negotiations Log</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Every AI sales agent bargain attempt, offered single-use coupon, and acceptance status.
            </p>
          </div>
          <button
            type="button"
            onClick={loadNegotiations}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading negotiations...</div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No negotiations logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600 uppercase">
                    <th className="py-3 px-4">Date (IST)</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4 text-right">Asked</th>
                    <th className="py-3 px-4 text-right">Offered</th>
                    <th className="py-3 px-4">Coupon</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {r.created_at ? formatISTDateTime(r.created_at) : "—"}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{r.customer_name}</td>
                      <td className="py-3 px-4 text-slate-800">{r.product_name || "—"}</td>
                      <td className="py-3 px-4 text-right text-slate-700">
                        {r.asked_price != null ? `₹${r.asked_price.toLocaleString("en-IN")}` : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {r.offered_price != null ? `₹${r.offered_price.toLocaleString("en-IN")}` : "—"}
                        {r.discount_amount ? (
                          <span className="text-emerald-700 font-normal"> (-₹{r.discount_amount})</span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-800">
                        {r.coupon_code || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                            r.status === "accepted"
                              ? "bg-emerald-100 text-emerald-800"
                              : r.status === "offered"
                              ? "bg-sky-100 text-sky-800"
                              : r.status === "declined"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
