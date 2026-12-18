"use client";

import React, { useState, useEffect, useRef } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  ShoppingBag, RefreshCw, CheckCircle2, XCircle, Clock,
  Phone, MapPin, Package, CreditCard, AlertCircle, Eye,
  ChevronDown, ChevronUp, Image as ImageIcon, Printer
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { formatISTDateTime } from "@/lib/time";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api-proxy";

interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  product_image: string | null;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface AdminOrder {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  status: string;
  payment_method: string;
  payment_screenshot: string | null;
  total_amount: number;
  shipping_address: {
    name?: string;
    phone?: string;
    address?: string;
    pincode?: string;
  } | null;
  delivery_min_days?: number | null;
  delivery_max_days?: number | null;
  delivery_estimate?: string | null;
  courier_name?: string | null;
  tracking_id?: string | null;
  payment_status?: string | null;
  payment_channel?: string | null;
  coupon_code?: string | null;
  discount_amount?: number | null;
  cancel_reason?: string | null;
  created_at: string;
  items: OrderItem[];
}

function statusBadge(status: string) {
  const styles: Record<string, string> = {
    "Placed": "bg-blue-100 text-blue-700 border-blue-300",
    "Placed (COD)": "bg-blue-100 text-blue-700 border-blue-300",
    "Payment pending verification": "bg-amber-100 text-amber-700 border-amber-300",
    "Confirmed": "bg-emerald-100 text-emerald-700 border-emerald-300",
    "Verified": "bg-emerald-100 text-emerald-700 border-emerald-300",
    "Packed": "bg-cyan-100 text-cyan-700 border-cyan-300",
    "Out for delivery": "bg-indigo-100 text-indigo-700 border-indigo-300",
    "Shipped": "bg-indigo-100 text-indigo-700 border-indigo-300",
    "Delivered": "bg-green-100 text-green-700 border-green-300",
    "delivered": "bg-green-100 text-green-700 border-green-300",
    "Returned": "bg-purple-100 text-purple-700 border-purple-300",
    "Payment rejected": "bg-rose-100 text-rose-700 border-rose-300",
    "Cancelled": "bg-gray-100 text-gray-500 border-gray-300",
  };
  const cls = styles[status] || "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${cls}`}>
      {status}
    </span>
  );
}

function getAllowedNextStatuses(currentStatus: string): string[] {
  const s = (currentStatus || "").trim().toLowerCase();
  if (s === "delivered" || s === "cancelled" || s === "returned" || s === "payment rejected" || s === "refunded") {
    return [];
  }
  if (s === "shipped" || s === "out for delivery") {
    return ["Delivered"];
  }
  if (s === "packed") {
    return ["Shipped", "Cancelled"];
  }
  if (s === "confirmed" || s === "verified" || s === "processing") {
    return ["Packed", "Cancelled"];
  }
  return ["Confirmed", "Cancelled"];
}

function paymentBadge(method: string) {
  if (method === "upi") {
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-700 border border-violet-200"><CreditCard className="w-3 h-3" /> UPI QR</span>;
  }
  return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-200"><Package className="w-3 h-3" /> Cash on Delivery</span>;
}

export default function AdminOrdersPage() {
  const [data, setData] = useState<{
    total: number;
    pending_verification: number;
    summary?: {
      cod_count: number;
      cod_revenue: number;
      cod_paid_count: number;
      online_count: number;
      online_revenue: number;
      online_paid_count: number;
      total_discount_given: number;
    };
    orders: AdminOrder[];
  } | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<"all" | "cod" | "online">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [shippingOrderId, setShippingOrderId] = useState<number | null>(null);
  const [courierInput, setCourierInput] = useState<string>("Delhivery");
  const [customCourierInput, setCustomCourierInput] = useState<string>("");
  const [trackingIdInput, setTrackingIdInput] = useState<string>("");
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>("");

  const loadOrders = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<any>("/orders/admin/list");
      setData(res);
    } catch (err) {
      console.error("Failed to load orders:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const updateStatus = async (
    orderId: number,
    newStatus: string,
    extra?: { courier_name?: string; tracking_id?: string; cancel_reason?: string }
  ) => {
    setUpdatingId(orderId);
    try {
      await fetchApi<any>(`/orders/admin/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, ...extra }),
      });
      setShippingOrderId(null);
      setCancellingOrderId(null);
      setCancelReasonInput("");
      setTrackingIdInput("");
      await loadOrders();
    } catch (err: any) {
      console.error("Failed to update status:", err);
      alert(err?.message || "Failed to update order status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusActionClick = (order: AdminOrder, targetStatus: string) => {
    if (targetStatus === "Shipped") {
      setCancellingOrderId(null);
      setShippingOrderId(order.id);
      setCourierInput(order.courier_name || "Delhivery");
      setCustomCourierInput("");
      setTrackingIdInput(order.tracking_id || "");
      return;
    }
    if (targetStatus === "Cancelled") {
      setShippingOrderId(null);
      setCancellingOrderId(order.id);
      setCancelReasonInput("");
      return;
    }
    if (targetStatus === "Delivered") {
      if (!window.confirm(`Mark order #${order.order_number} as Delivered?${order.payment_method === "cod" ? " This will also mark Cash on Delivery payment as received." : ""}`)) {
        return;
      }
    }
    updateStatus(order.id, targetStatus);
  };

  const handleConfirmShipped = (order: AdminOrder) => {
    const finalCourier = courierInput === "Other" ? (customCourierInput.trim() || "Other") : courierInput;
    const cleanTrk = trackingIdInput.trim();
    if (!finalCourier || !cleanTrk) {
      alert("Please select a courier and enter a tracking ID.");
      return;
    }
    updateStatus(order.id, "Shipped", { courier_name: finalCourier, tracking_id: cleanTrk });
  };

  const handleConfirmCancel = (order: AdminOrder) => {
    const reason = cancelReasonInput.trim();
    if (!reason) {
      alert("Please enter a cancellation reason.");
      return;
    }
    if (!window.confirm(`Confirm cancelling order #${order.order_number}? Stock will be added back.`)) {
      return;
    }
    updateStatus(order.id, "Cancelled", { cancel_reason: reason });
  };

  const formatDate = (iso: string) => {
    return formatISTDateTime(iso);
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-24 space-y-3 flex-col">
          <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
          <span className="text-xs text-slate-500 font-medium">Loading orders...</span>
        </div>
      </AdminLayout>
    );
  }

  if (!data) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-24 text-slate-400 text-sm">
          Failed to load orders. <button onClick={loadOrders} className="ml-2 text-emerald-600 font-semibold underline">Retry</button>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <ShoppingBag className="w-7 h-7 text-emerald-600" />
              Orders
            </h1>
            <p className="text-xs text-slate-500 mt-1">All orders placed through the ShopSense chat interface</p>
          </div>
          <button
            onClick={loadOrders}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />
            Refresh
          </button>
        </div>

        {/* Summary Cards (with COD vs Online Report) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium mb-1">Total Orders</div>
            <div className="text-3xl font-bold text-slate-900">{data.total}</div>
            {data.summary && (
              <div className="text-[11px] text-slate-500 mt-1">
                Coupons saved: ₹{data.summary.total_discount_given.toLocaleString("en-IN")}
              </div>
            )}
          </div>
          <div className="bg-orange-50 rounded-2xl border border-orange-200 p-5 shadow-sm">
            <div className="text-xs text-orange-800 font-medium mb-1">COD Orders ({data.summary?.cod_count ?? 0})</div>
            <div className="text-2xl font-bold text-orange-800">
              ₹{(data.summary?.cod_revenue ?? 0).toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-orange-700 mt-1">
              Paid on delivery: {data.summary?.cod_paid_count ?? 0}
            </div>
          </div>
          <div className="bg-violet-50 rounded-2xl border border-violet-200 p-5 shadow-sm">
            <div className="text-xs text-violet-800 font-medium mb-1">Online / UPI ({data.summary?.online_count ?? 0})</div>
            <div className="text-2xl font-bold text-violet-800">
              ₹{(data.summary?.online_revenue ?? 0).toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] text-violet-700 mt-1">
              Verified paid: {data.summary?.online_paid_count ?? 0} • Pending: {data.pending_verification}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-sm">
            <div className="text-xs text-emerald-700 font-medium mb-1">Total Revenue</div>
            <div className="text-2xl font-bold text-emerald-700">
              ₹{data.orders.reduce((sum, o) => sum + o.total_amount, 0).toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* COD vs Online Tabs */}
        <div className="flex flex-wrap gap-2">
          {(["all", "cod", "online"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPaymentFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                paymentFilter === tab
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab === "all" ? `All (${data.orders.length})` : tab === "cod" ? `COD (${data.summary?.cod_count ?? 0})` : `Online / UPI (${data.summary?.online_count ?? 0})`}
            </button>
          ))}
        </div>

        {/* Orders List */}
        {(() => {
          const visibleOrders = data.orders.filter((o) => {
            if (paymentFilter === "cod") return (o.payment_method || "cod").toLowerCase() === "cod";
            if (paymentFilter === "online") return ["upi", "online"].includes((o.payment_method || "").toLowerCase());
            return true;
          });
          return visibleOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No orders yet</p>
            <p className="text-xs mt-1">Orders placed through the chat will appear here</p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const isExpanded = expandedOrder === order.id;
              const isPendingVerification = order.status === "Payment pending verification";
              const item = order.items[0];

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${isPendingVerification ? "border-amber-300" : "border-slate-200"}`}
                >
                  {/* Order Row Header */}
                  <div
                    className="p-4 flex items-center gap-4 cursor-pointer hover:bg-slate-50/60 transition-colors"
                    onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                  >
                    {/* Product thumbnail */}
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                      {item?.product_image ? (
                        <img
                          src={`${API_BASE}${item.product_image}`}
                          alt={item.product_name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">#{order.order_number}</span>
                        {statusBadge(order.status)}
                        {paymentBadge(order.payment_method)}
                        {isPendingVerification && (
                          <span className="animate-pulse text-[10px] text-amber-600 font-bold uppercase tracking-wider">⚠ Action Required</span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-slate-900 truncate">{item?.product_name || "Unknown Product"}</div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>Size: <span className="font-semibold text-slate-700">{item?.size || "?"}</span></span>
                        <span>Qty: <span className="font-semibold text-slate-700">{item?.quantity || 1}</span></span>
                        <span className="font-bold text-emerald-700">₹{order.total_amount.toLocaleString("en-IN")}</span>
                        {order.coupon_code && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                            {order.coupon_code} (-₹{(order.discount_amount || 0).toLocaleString("en-IN")})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Customer & Date */}
                    <div className="hidden sm:block text-right shrink-0 space-y-1">
                      <div className="text-sm font-bold text-slate-900">{order.customer_name}</div>
                      <div className="text-xs text-slate-600">{order.customer_phone}</div>
                      <div className="text-xs text-slate-500">{formatDate(order.created_at)}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`/admin/invoices/${order.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">View / Print invoice</span>
                      </a>
                      <div className="text-slate-400">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Order Details */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 p-4 space-y-4 bg-slate-50/40">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Customer Details */}
                        <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Customer Details</h4>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-semibold text-slate-800">{order.customer_name}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{order.customer_phone}</span>
                          </div>
                          {order.shipping_address && (
                            <div className="flex items-start gap-2 text-xs text-slate-500">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                              <span>
                                {order.shipping_address.address}
                                {order.shipping_address.pincode && `, Pincode: ${order.shipping_address.pincode}`}
                              </span>
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400">Ordered: {formatDate(order.created_at)}</div>
                        </div>

                        {/* Order Details */}
                        <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Order Details</h4>
                          {order.items.map((itm) => (
                            <div key={itm.id} className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                                {itm.product_image ? (
                                  <img src={`${API_BASE}${itm.product_image}`} alt={itm.product_name} className="w-full h-full object-cover object-top" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center"><Package className="w-4 h-4 text-slate-300" /></div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-bold text-slate-800 truncate">{itm.product_name}</div>
                                <div className="text-[11px] text-slate-500">Size: {itm.size} · Qty: {itm.quantity} · ₹{itm.unit_price.toLocaleString("en-IN")}/each</div>
                              </div>
                              <div className="text-sm font-bold text-emerald-700">₹{itm.total_price.toLocaleString("en-IN")}</div>
                            </div>
                          ))}
                          <div className="pt-2 border-t border-slate-100 flex justify-between text-xs font-bold">
                            <span className="text-slate-500">Total</span>
                            <span className="text-slate-900">₹{order.total_amount.toLocaleString("en-IN")}</span>
                          </div>
                          {order.delivery_estimate && (
                            <div className="flex justify-between text-xs pt-1">
                              <span className="text-slate-500 font-medium">Delivery Time</span>
                              <span className="font-semibold text-emerald-700">{order.delivery_estimate}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500 font-medium">Payment</span>
                            <span className={`font-semibold ${order.payment_status === "paid" ? "text-emerald-700" : "text-slate-700"}`}>
                              {order.payment_status === "paid" ? "Received (Paid)" : order.payment_status || "Pending"}
                            </span>
                          </div>
                          {(order.courier_name || order.tracking_id) && (
                            <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                              <div className="flex justify-between">
                                <span className="text-slate-500 font-medium">Courier</span>
                                <span className="font-semibold text-slate-900">{order.courier_name || "—"}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500 font-medium">Tracking ID</span>
                                <span className="font-mono font-bold text-indigo-700">{order.tracking_id || "—"}</span>
                              </div>
                            </div>
                          )}
                          {order.cancel_reason && (
                            <div className="flex justify-between text-xs text-rose-700 pt-1">
                              <span className="font-medium">Cancel Reason</span>
                              <span className="font-semibold">{order.cancel_reason}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* UPI Payment Screenshot */}
                      {order.payment_method === "upi" && (
                        <div className="bg-violet-50 rounded-xl p-4 border border-violet-100">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-violet-600 mb-3">UPI Payment Screenshot</h4>
                          {order.payment_screenshot ? (
                            <div className="flex items-start gap-4">
                              <button
                                onClick={() => setLightboxImg(`${API_BASE}${order.payment_screenshot}`)}
                                className="shrink-0"
                              >
                                <img
                                  src={`${API_BASE}${order.payment_screenshot}`}
                                  alt="Payment screenshot"
                                  className="w-20 h-20 object-cover rounded-xl border border-violet-200 hover:scale-105 transition-transform cursor-zoom-in shadow-sm"
                                />
                              </button>
                              <div className="flex-1 space-y-2">
                                <div className="text-xs text-slate-500">Customer has uploaded a payment screenshot. Verify and approve or reject the payment.</div>
                                <div className="flex gap-2 flex-wrap">
                                  <button
                                    disabled={updatingId === order.id}
                                    onClick={() => updateStatus(order.id, "Verified")}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
                                  >
                                    {updatingId === order.id ? (
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    )}
                                    Verify Payment
                                  </button>
                                  <button
                                    disabled={updatingId === order.id}
                                    onClick={() => updateStatus(order.id, "Payment rejected")}
                                    className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    Reject
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-xs text-amber-600">
                              <Clock className="w-4 h-4" />
                              <span>Waiting for customer to upload payment screenshot...</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Simple Single Order Status Control */}
                      {order.status !== "Payment pending verification" && (
                        <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700">
                              Order Status: <span className="text-slate-900">{order.status}</span>
                            </span>
                            {getAllowedNextStatuses(order.status).length === 0 ? (
                              <span className="text-xs text-slate-500 font-medium">
                                Final status ({order.status}) — locked
                              </span>
                            ) : (
                              <div className="flex gap-2 flex-wrap">
                                {getAllowedNextStatuses(order.status).map((s) => (
                                  <button
                                    key={s}
                                    disabled={updatingId === order.id}
                                    onClick={() => handleStatusActionClick(order, s)}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors disabled:opacity-50 cursor-pointer ${
                                      s === "Cancelled"
                                        ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {updatingId === order.id ? "..." : `Mark ${s}`}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Ship Order Courier & Tracking ID Form */}
                          {shippingOrderId === order.id && (
                            <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3 text-xs">
                              <div className="font-bold text-indigo-900">Enter Shipping &amp; Tracking Details</div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Courier</label>
                                  <select
                                    value={courierInput}
                                    onChange={(e) => setCourierInput(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium"
                                  >
                                    <option value="India Post">India Post</option>
                                    <option value="Delhivery">Delhivery</option>
                                    <option value="DTDC">DTDC</option>
                                    <option value="Other">Other</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Tracking ID</label>
                                  <div className="flex gap-1.5">
                                    <input
                                      type="text"
                                      placeholder="e.g. SSAI-TRK-000123"
                                      value={trackingIdInput}
                                      onChange={(e) => setTrackingIdInput(e.target.value)}
                                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTrackingIdInput(`SSAI-TRK-${String(order.id).padStart(6, "0")}`)
                                      }
                                      className="px-2.5 py-2 bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-300 rounded-xl font-bold whitespace-nowrap cursor-pointer"
                                    >
                                      Generate sample ID
                                    </button>
                                  </div>
                                </div>
                              </div>
                              {courierInput === "Other" && (
                                <input
                                  type="text"
                                  placeholder="Enter courier name (optional)"
                                  value={customCourierInput}
                                  onChange={(e) => setCustomCourierInput(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                                />
                              )}
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => handleConfirmShipped(order)}
                                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
                                >
                                  Save &amp; Mark Shipped
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShippingOrderId(null)}
                                  className="px-3 py-2 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Cancel Order Reason & Confirmation Form */}
                          {cancellingOrderId === order.id && (
                            <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-2.5 text-xs">
                              <div className="font-bold text-rose-900">Enter Cancellation Reason</div>
                              <input
                                type="text"
                                placeholder="e.g. Customer requested cancellation / Out of stock"
                                value={cancelReasonInput}
                                onChange={(e) => setCancelReasonInput(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white text-slate-900"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => handleConfirmCancel(order)}
                                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
                                >
                                  Confirm Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCancellingOrderId(null)}
                                  className="px-3 py-2 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl cursor-pointer"
                                >
                                  Keep Order
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
        })()}
      </div>

      {/* Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div className="relative max-w-lg w-full" onClick={e => e.stopPropagation()}>
            <img src={lightboxImg} alt="Payment screenshot" className="w-full rounded-2xl shadow-2xl" />
            <button
              onClick={() => setLightboxImg(null)}
              className="absolute -top-3 -right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg text-slate-700 hover:bg-slate-100"
            >✕</button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
