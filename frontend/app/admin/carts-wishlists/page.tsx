"use client";

import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { fetchApi, resolveMediaUrl, handleImageError } from "@/lib/api";
import { ShoppingBag, Heart, Search } from "lucide-react";

export default function CartsAndWishlistsPage() {
  const [activeTab, setActiveTab] = useState<"wishlists" | "carts">("wishlists");
  const [rows, setRows] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [notOrdered, setNotOrdered] = useState(false);

  useEffect(() => {
    const endpoint = activeTab === "wishlists"
      ? "/admin/carts-wishlists/wishlists"
      : `/admin/carts-wishlists/carts?not_ordered=${notOrdered}`;
    fetchApi<any[]>(endpoint).then(setRows).catch((err) => console.error(err));
  }, [activeTab, notOrdered]);

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return `${row.customer_name || ""} ${row.phone || ""}`.toLowerCase().includes(query);
  });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <h1 className="text-2xl font-bold text-slate-900">Carts and Wishlists</h1>
          <p className="text-sm text-slate-600 mt-1">Customer cart and wishlist activity.</p>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button type="button" onClick={() => setActiveTab("wishlists")} className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${activeTab === "wishlists" ? "bg-white text-pink-700 shadow-sm" : "text-slate-600"}`}>
              <Heart className="w-4 h-4" /> Wishlists
            </button>
            <button type="button" onClick={() => setActiveTab("carts")} className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${activeTab === "carts" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600"}`}>
              <ShoppingBag className="w-4 h-4" /> Carts
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone" className="pl-9 pr-3 py-2 w-64 max-w-full rounded-xl border border-slate-200 text-sm outline-none focus:border-slate-400" />
            </div>
            {activeTab === "carts" && (
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={notOrdered} onChange={(e) => setNotOrdered(e.target.checked)} />
                Carts not yet ordered
              </label>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Size</th>
                {activeTab === "carts" && <th className="px-5 py-3">Quantity</th>}
                <th className="px-5 py-3">Date added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row, index) => (
                <tr key={`${row.product_id}-${row.phone}-${index}`} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-slate-900">{row.customer_name || "Guest"}</td>
                  <td className="px-5 py-3 text-slate-600">{row.phone || "-"}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <img src={resolveMediaUrl(row.product_image)} alt={row.product_name} onError={handleImageError} className="w-12 h-14 rounded-lg object-cover border border-slate-200 bg-slate-100" />
                      <span className="font-semibold text-slate-900">{row.product_name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{row.size || "-"}</td>
                  {activeTab === "carts" && <td className="px-5 py-3 font-bold text-slate-900">{row.quantity}</td>}
                  <td className="px-5 py-3 text-slate-600">{row.date ? new Date(row.date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filteredRows.length && <p className="py-10 text-center text-sm text-slate-500">No activity found.</p>}
        </div>
      </div>
    </AdminLayout>
  );
}
