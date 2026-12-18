"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  RotateCcw, RefreshCw, CheckCircle2, XCircle, Truck,
  Clock, Package, Phone, ArrowRightLeft, History
} from "lucide-react";
import { fetchApi, resolveMediaUrl } from "@/lib/api";
import { formatISTDateTime } from "@/lib/time";

interface ReturnHistoryItem {
  id: number;
  from_status: string | null;
  to_status: string;
  changed_by: string;
  note: string | null;
  created_at: string | null;
}

interface AdminReturnRequest {
  id: number;
  request_type: "return" | "replace";
  status: string;
  reason: string;
  photo_url: string | null;
  delivery_person: string | null;
  rejection_reason: string | null;
  order_id: number;
  order_number: string;
  order_total: number;
  order_discount_amount?: number;
  order_coupon_code?: string | null;
  payment_method: string;
  refund_method?: string | null;
  refund_destination?: string | null;
  refund_status?: string | null;
  refund_amount?: number | null;
  refund_reference?: string | null;
  customer_name: string;
  customer_phone: string;
  original_item: {
    product_name: string;
    size: string | null;
    color: string | null;
    product_image: string | null;
  };
  replacement_item: {
    product_id: number;
    product_name: string;
    size: string | null;
    color: string | null;
    product_image: string | null;
    replacement_order_id: number | null;
  } | null;
  created_at: string | null;
  updated_at: string | null;
  history: ReturnHistoryItem[];
}

function requestStatusBadge(status: string) {
  const styles: Record<string, string> = {
    "Return requested": "bg-amber-100 text-amber-800 border-amber-300",
    "Approved": "bg-blue-100 text-blue-800 border-blue-300",
    "Picked up": "bg-indigo-100 text-indigo-800 border-indigo-300",
    "Refunded": "bg-emerald-100 text-emerald-800 border-emerald-300",
    "Rejected": "bg-rose-100 text-rose-800 border-rose-300",
  };
  const cls = styles[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${cls}`}>
      {status}
    </span>
  );
}

export default function AdminReturnsPage() {
  const [requests, setRequests] = useState<AdminReturnRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const loadRequests = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<{ total: number; requests: AdminReturnRequest[] }>("/orders/admin/returns");
      setRequests(res?.requests || []);
    } catch (err) {
      console.error("Failed to load return/replacement requests:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const updateReturnStatus = async (
    id: number,
    newStatus: string,
    opts?: { rejection_reason?: string }
  ) => {
    setUpdatingId(id);
    try {
      await fetchApi(`/orders/admin/returns/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: newStatus,
          rejection_reason: opts?.rejection_reason,
        }),
      });
      await loadRequests();
    } catch (err: any) {
      alert(err?.message || "Failed to update request status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleReject = (id: number) => {
    const reason = window.prompt("Enter reason for rejecting this request:")?.trim();
    if (!reason) return;
    updateReturnStatus(id, "Rejected", { rejection_reason: reason });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <RotateCcw className="w-7 h-7 text-emerald-600" />
              Returns &amp; Replacements
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Review customer return and replacement requests. Every status update automatically notifies the customer&apos;s chat.
            </p>
          </div>
          <button
            type="button"
            onClick={loadRequests}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs self-start cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="text-xs text-slate-500 font-medium mb-1">Total Requests</div>
            <div className="text-3xl font-bold text-slate-900">{requests.length}</div>
          </div>
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 shadow-2xs">
            <div className="text-xs text-amber-800 font-medium mb-1">Pending Review</div>
            <div className="text-3xl font-bold text-amber-800">
              {requests.filter((r) => r.status === "Return requested" || r.status === "requested").length}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-2xs">
            <div className="text-xs text-emerald-800 font-medium mb-1">Completed / Refunded</div>
            <div className="text-3xl font-bold text-emerald-800">
              {requests.filter((r) => r.status === "Refunded").length}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-3">
            <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
            <span className="text-sm text-slate-500 font-medium">Loading requests...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium text-slate-600">No return or replacement requests yet</p>
            <p className="text-xs mt-1">Requests submitted by customers in chat will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => {
              const isPending = req.status === "Return requested" || req.status === "requested";
              const isApproved = req.status === "Approved";
              const isPickedUp = req.status === "Picked up";
              const isFinal = req.status === "Refunded" || req.status === "Rejected";

              return (
                <div key={req.id} className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                  {/* Top Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">REQ #{req.id}</span>
                      <span className="font-mono text-xs font-bold text-slate-900">Order #{req.order_number}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                          req.request_type === "replace"
                            ? "bg-violet-100 text-violet-800 border-violet-200"
                            : "bg-sky-100 text-sky-800 border-sky-200"
                        }`}
                      >
                        {req.request_type === "replace" ? (
                          <>
                            <ArrowRightLeft className="w-3 h-3" />
                            <span>Replacement</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3 h-3" />
                            <span>Return</span>
                          </>
                        )}
                      </span>
                      {requestStatusBadge(req.status)}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{req.created_at ? formatISTDateTime(req.created_at) : ""}</span>
                    </div>
                  </div>

                  {/* Main Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    {/* Customer & Reason */}
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Customer &amp; Reason</div>
                      <div className="font-bold text-slate-900 text-sm">{req.customer_name}</div>
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{req.customer_phone || "—"}</span>
                      </div>
                      <div className="pt-1">
                        <span className="font-semibold text-slate-700">Reason: </span>
                        <span className="text-slate-800">{req.reason}</span>
                      </div>
                      {req.rejection_reason && (
                        <div className="text-rose-700 font-semibold">
                          Rejection Reason: {req.rejection_reason}
                        </div>
                      )}
                      {req.request_type === "return" && (
                        <div className="pt-1.5 border-t border-slate-200 space-y-0.5 text-[11px]">
                          <div>
                            <span className="font-semibold text-slate-700">Refund Route: </span>
                            <span className="font-bold text-slate-900">
                              {req.refund_method === "original_payment" ? "Original Online/UPI Payment" : "COD → UPI / Masked Bank"}
                            </span>
                          </div>
                          {req.refund_destination && (
                            <div className="text-slate-600 font-mono">To: {req.refund_destination}</div>
                          )}
                          <div className="text-emerald-700 font-bold">
                            Amount: ₹{(req.refund_amount ?? req.order_total).toLocaleString("en-IN")} • {req.refund_status || "pending"}
                            {req.refund_reference ? ` (${req.refund_reference})` : ""}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Items */}
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Item Details</div>
                      <div className="flex items-center gap-2.5">
                        {req.original_item.product_image && (
                          <img
                            src={resolveMediaUrl(req.original_item.product_image)}
                            alt={req.original_item.product_name}
                            className="w-12 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
                          />
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{req.original_item.product_name}</div>
                          <div className="text-slate-600">
                            Size: {req.original_item.size || "?"} • {req.original_item.color || ""}
                          </div>
                          <div className="font-bold text-emerald-700">
                            Order Total: ₹{req.order_total.toLocaleString("en-IN")} ({req.payment_method.toUpperCase()})
                          </div>
                        </div>
                      </div>

                      {req.replacement_item && (
                        <div className="pt-2 border-t border-slate-200">
                          <div className="text-[11px] font-bold text-violet-700 mb-1">Requested Replacement:</div>
                          <div className="font-bold text-slate-900">{req.replacement_item.product_name}</div>
                          <div className="text-slate-600">
                            Size: {req.replacement_item.size || "?"} • {req.replacement_item.color || ""}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Uploaded Photo */}
                    <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Customer Photo</div>
                      {req.photo_url ? (
                        <button
                          type="button"
                          onClick={() => setLightboxImg(resolveMediaUrl(req.photo_url))}
                          className="cursor-zoom-in"
                        >
                          <img
                            src={resolveMediaUrl(req.photo_url)}
                            alt="Return evidence"
                            className="w-24 h-24 object-cover rounded-xl border border-slate-200 hover:scale-105 transition-transform"
                          />
                        </button>
                      ) : (
                        <div className="text-slate-400 italic py-4">No photo uploaded</div>
                      )}
                    </div>
                  </div>

                  {/* Admin Actions */}
                  {!isFinal && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === req.id}
                            onClick={() => updateReturnStatus(req.id, "Approved")}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === req.id}
                            onClick={() => handleReject(req.id)}
                            className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {isApproved && (
                        <button
                          type="button"
                          disabled={updatingId === req.id}
                          onClick={() => updateReturnStatus(req.id, "Picked up")}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60 self-start"
                        >
                          <Truck className="w-4 h-4" />
                          <span>Mark Picked up</span>
                        </button>
                      )}

                      {isPickedUp && (
                        <button
                          type="button"
                          disabled={updatingId === req.id}
                          onClick={() => updateReturnStatus(req.id, "Refunded")}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-60 self-start"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{req.request_type === "replace" ? "Mark Completed / Settled" : "Mark Refunded (Owner Handled)"}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Audit History */}
                  {req.history && req.history.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                        <History className="w-3.5 h-3.5" />
                        <span>Request History</span>
                      </div>
                      <div className="space-y-1 text-[11px] text-slate-600">
                        {req.history.map((h) => (
                          <div key={h.id} className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-slate-400">
                              {h.created_at ? formatISTDateTime(h.created_at) : ""}
                            </span>
                            <span className="font-bold text-slate-800">
                              {h.from_status ? `${h.from_status} → ${h.to_status}` : h.to_status}
                            </span>
                            <span className="text-slate-400">({h.changed_by})</span>
                            {h.note && <span className="text-slate-600">— {h.note}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div className="relative max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImg} alt="Customer upload" className="w-full rounded-2xl shadow-2xl" />
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="absolute -top-3 -right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg text-slate-700 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
