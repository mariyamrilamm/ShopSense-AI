"use client";

import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Tag, Plus, Trash2, RefreshCw, CheckCircle2, XCircle, Calendar } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface OfferItem {
  id: number;
  code: string;
  title: string;
  description: string | null;
  discount_type: "percent" | "flat";
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  valid_from: string | null;
  valid_until: string | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
}

export default function AdminOffersPage() {
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [usageLimit, setUsageLimit] = useState("");

  const loadOffers = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<{ offers: OfferItem[] }>("/admin/offers");
      setOffers(res?.offers || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load offers.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      await fetchApi("/admin/offers", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim() || code.trim().toUpperCase(),
          discount_type: discountType,
          discount_value: Number(discountValue),
          min_order_amount: Number(minOrderAmount || 0),
          max_discount: maxDiscount ? Number(maxDiscount) : null,
          valid_from: validFrom || null,
          valid_until: validUntil || null,
          usage_limit: usageLimit ? Number(usageLimit) : null,
          is_active: true,
        }),
      });
      setCode("");
      setTitle("");
      setDiscountValue("10");
      setMinOrderAmount("0");
      setMaxDiscount("");
      setValidFrom("");
      setValidUntil("");
      setUsageLimit("");
      setSuccess("Offer created!");
      await loadOffers();
    } catch (err: any) {
      setError(err?.message || "Failed to create offer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (offer: OfferItem) => {
    try {
      await fetchApi(`/admin/offers/${offer.id}`, {
        method: "PUT",
        body: JSON.stringify({ is_active: !offer.is_active }),
      });
      await loadOffers();
    } catch (err: any) {
      setError(err?.message || "Failed to update offer.");
    }
  };

  const handleDelete = async (offer: OfferItem) => {
    try {
      await fetchApi(`/admin/offers/${offer.id}`, { method: "DELETE" });
      await loadOffers();
    } catch (err: any) {
      setError(err?.message || "Failed to delete offer.");
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2.5">
              <Tag className="w-7 h-7 text-emerald-600" />
              <span>Offers &amp; Coupons</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Create server-validated discount codes with minimum order and validity dates.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOffers}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Create Offer Form */}
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="font-serif text-base font-bold text-slate-900">Create New Coupon</h3>
            <span className="text-xs text-slate-500">
              Rules: Flat discount max 10% of min order; Percentage discount requires Max Discount.
            </span>
          </div>
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}
          {success && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{success}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Coupon Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="FESTIVE15"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="15% Festive Offer"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "flat")}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Value *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Min Order (₹)</label>
              <input
                type="number"
                min="0"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Max Discount (₹) {discountType === "percent" ? "*" : ""}
              </label>
              <input
                type="number"
                min="0"
                placeholder={discountType === "percent" ? "Required for %" : "Optional"}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Valid From</label>
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-44">
              <label className="block text-xs font-bold text-slate-700 mb-1">Usage Limit</label>
              <input
                type="number"
                min="1"
                placeholder="Unlimited"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? "Creating..." : "Create Offer"}</span>
            </button>
          </div>
        </form>

        {/* Offers Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
              <tr>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Offer</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Validity</th>
                <th className="py-3 px-4">Usage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offers.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-mono font-bold text-emerald-700">{o.code}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{o.title}</div>
                    {o.min_order_amount > 0 && (
                      <div className="text-[11px] text-slate-500">Min order ₹{o.min_order_amount.toLocaleString("en-IN")}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-800">
                    {o.discount_type === "percent" ? `${o.discount_value}%` : `₹${o.discount_value}`}
                    {o.max_discount ? <span className="text-[11px] font-normal text-slate-500"> (max ₹{o.max_discount})</span> : null}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{o.valid_from || "Any"} → {o.valid_until || "No expiry"}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">
                    {o.used_count}{o.usage_limit ? ` / ${o.usage_limit}` : ""}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(o)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold cursor-pointer ${
                        o.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {o.is_active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span>{o.is_active ? "Active" : "Paused"}</span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(o)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete offer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {offers.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 text-sm">
                    No offers created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
