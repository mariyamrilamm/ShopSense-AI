"use client";

import React, { useState, useEffect, useRef } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  ShoppingBag, RefreshCw, CheckCircle2, XCircle, Clock,
  Phone, MapPin, Package, CreditCard, AlertCircle, Eye,
  ChevronDown, ChevronUp, Image as ImageIcon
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
  created_at: string;
  items: OrderItem[];
}

function statusBadge(status: string) {
  const styles: Record<string, string> = {
    "Placed (COD)": "bg-blue-100 text-blue-700 border-blue-300",
    "Payment pending verification": "bg-amber-100 text-amber-700 border-amber-300",
    "Verified": "bg-emerald-100 text-emerald-700 border-emerald-300",
    "Payment rejected": "bg-rose-100 text-rose-700 border-rose-300",
    "Shipped": "bg-indigo-100 text-indigo-700 border-indigo-300",
    "Delivered": "bg-green-100 text-green-700 border-green-300",
    "Cancelled": "bg-gray-100 text-gray-500 border-gray-300",
  };
  const cls = styles[status] || "bg-gray-100 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${cls}`}>
      {status}
    </span>
  );
}

function paymentBadge(method: string) {
  if (method === "upi") {
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-700 border border-violet-200"><CreditCard className="w-3 h-3" /> UPI QR</span>;
  }
  return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-200"><Package className="w-3 h-3" /> Cash on Delivery</span>;
}

export default function AdminOrdersPage() {
  const [data, setData] = useState<{ total: number; pending_verification: number; orders: AdminOrder[] } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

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

  const updateStatus = async (orderId: number, newStatus: string) => {
    setUpdatingId(orderId);
    try {
      await fetchApi<any>(`/orders/admin/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      await loadOrders();
    } catch (err) {
      console.error("Failed to update status:", err);
      alert("Failed to update order status. Please try again.");
    } finally {
      setUpdatingId(null);
    }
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

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="text-xs text-slate-500 font-medium mb-1">Total Orders</div>
            <div className="text-3xl font-bold text-slate-900">{data.total}</div>
          </div>
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 shadow-sm">
            <div className="text-xs text-amber-700 font-medium mb-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> Awaiting UPI Verification
            </div>
            <div className="text-3xl font-bold text-amber-700">{data.pending_verification}</div>
          </div>
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-sm">
            <div className="text-xs text-emerald-700 font-medium mb-1">Total Revenue</div>
            <div className="text-3xl font-bold text-emerald-700">
              ₹{data.orders.reduce((sum, o) => sum + o.total_amount, 0).toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Orders List */}
        {data.orders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No orders yet</p>
            <p className="text-xs mt-1">Orders placed through the chat will appear here</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.orders.map((order) => {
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
                      </div>
                    </div>

                    {/* Customer & Date */}
                    <div className="hidden sm:block text-right shrink-0 space-y-1">
                      <div className="text-sm font-bold text-slate-900">{order.customer_name}</div>
                      <div className="text-xs text-slate-600">{order.customer_phone}</div>
                      <div className="text-xs text-slate-500">{formatDate(order.created_at)}</div>
                    </div>

                    <div className="text-slate-400 shrink-0">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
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

                      {/* COD status update */}
                      {order.payment_method === "cod" && (
                        <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-orange-600 mb-2">COD Order Management</h4>
                          <div className="flex gap-2 flex-wrap">
                            {["Shipped", "Delivered", "Cancelled"].map((s) => (
                              <button
                                key={s}
                                disabled={updatingId === order.id || order.status === s}
                                onClick={() => updateStatus(order.id, s)}
                                className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors disabled:opacity-50 cursor-pointer ${
                                  order.status === s
                                    ? "bg-slate-100 text-slate-500 border-slate-200"
                                    : s === "Cancelled"
                                    ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                }`}
                              >
                                {updatingId === order.id ? "..." : s}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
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
