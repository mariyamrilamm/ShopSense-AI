"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  Boxes, AlertTriangle, Check, RefreshCw, ShoppingCart, 
  ArrowUpRight, ShieldAlert, PackagePlus 
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminInventoryPage() {
  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [restockRecs, setRestockRecs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [inv, restocks] = await Promise.all([
        fetchApi<any[]>("/admin/inventory"),
        fetchApi<any[]>("/admin/restock/suggestions"),
      ]);
      setInventoryList(inv || []);
      setRestockRecs(restocks || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApproveRestock = async (rec: any) => {
    setApprovingId(rec.variant_id);
    try {
      const res = await fetchApi<any>("/admin/actions/approve", {
        method: "POST",
        body: JSON.stringify({
          action_type: "RESTOCK_APPROVED",
          target_id: rec.variant_id,
          custom_value: rec.suggested_restock_units,
          notes: `Approved restock from supplier ${rec.supplier_name}`,
        }),
      });

      alert(res.message);
      await loadData();
    } catch (err: any) {
      alert("Error: " + err.message);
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
              Live Inventory & Smart Restocking
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Multi-variant stock levels, safety thresholds, and AI-recommended restocking quantities.
            </p>
          </div>

          <button
            onClick={loadData}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs self-start"
          >
            <RefreshCw className="w-3.5 h-3.5 text-brand-500" />
            <span>Sync Stock Data</span>
          </button>
        </div>

        {/* AI Restocking Suggestions (Part 8 D & 9 C) */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <PackagePlus className="w-4 h-4 text-brand-500" />
                <span>Smart Restocking Recommendations</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Calculated using weekly sales velocity, supplier lead time, and safety buffers. Requires admin approval.
              </p>
            </div>
            <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              {restockRecs.length} Action Items
            </span>
          </div>

          {restockRecs.length === 0 ? (
            <div className="text-center py-6 text-xs text-emerald-600 font-medium">
              ✓ All variants are currently above reorder safety points.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {restockRecs.map((rec) => (
                <div
                  key={rec.variant_id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900 truncate">{rec.product_name}</span>
                      <span
                        className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          rec.urgency === "critical"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {rec.urgency}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500">
                      Variant: <span className="font-mono text-slate-700 font-medium">{rec.sku}</span> ({rec.size}, {rec.color})
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3 p-2.5 bg-white rounded-xl border border-slate-200/80 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">Available Stock:</span>
                        <span className="font-bold text-slate-800">{rec.current_available} units</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Weekly Velocity:</span>
                        <span className="font-bold text-slate-800">{rec.sales_velocity_weekly} units/wk</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Lead Time:</span>
                        <span className="font-bold text-slate-800">{rec.supplier_lead_time_days} days</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Estimated Cost:</span>
                        <span className="font-bold text-brand-600">₹{rec.estimated_cost.toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleApproveRestock(rec)}
                    disabled={approvingId === rec.variant_id}
                    className="w-full py-2 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-xl text-xs font-semibold hover:shadow-md transition-all flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {approvingId === rec.variant_id
                        ? "Approving..."
                        : `Approve Order (${rec.suggested_restock_units} units)`}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Variant Stock Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-slate-900">
              Variant Inventory Status
            </h3>
            <span className="text-xs text-slate-500">
              Reserved stock tracked separately from available stock
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Variant SKU</th>
                  <th className="py-3.5 px-4">Product Name</th>
                  <th className="py-3.5 px-4">Size & Colour</th>
                  <th className="py-3.5 px-4">Available</th>
                  <th className="py-3.5 px-4">Reserved</th>
                  <th className="py-3.5 px-4">Incoming</th>
                  <th className="py-3.5 px-4">Total Stock</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventoryList.map((item) => (
                  <tr key={item.variant_id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-slate-800">{item.sku_variant}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{item.product_name}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {item.size} • {item.color}
                    </td>
                    <td className="py-3 px-4 font-bold">
                      {item.available_stock <= 0 ? (
                        <span className="text-red-600">0</span>
                      ) : item.available_stock <= item.reorder_point ? (
                        <span className="text-amber-600">{item.available_stock}</span>
                      ) : (
                        <span className="text-emerald-700">{item.available_stock}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{item.reserved_stock}</td>
                    <td className="py-3 px-4 text-blue-600 font-medium">{item.incoming_stock}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{item.total_stock}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.status === "Out of Stock"
                            ? "bg-red-50 text-red-600"
                            : item.status === "Low Stock"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
