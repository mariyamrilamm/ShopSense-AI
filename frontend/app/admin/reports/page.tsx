"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Calendar, Download, Printer, RefreshCw, ShoppingBag, IndianRupee, AlertTriangle, FileText, ExternalLink } from "lucide-react";
import { fetchApi, getAuthToken, API_BASE_URL } from "@/lib/api";

interface DailyReport {
  date: string;
  timezone: string;
  orders_count: number;
  status_breakdown: Record<string, number>;
  revenue: {
    gross_sales: number;
    coupon_discounts: number;
    refunds_issued: number;
    net_revenue: number;
  };
  payment_breakdown: {
    cod: { orders_count: number; revenue: number; payment_states: Record<string, number> };
    online: { orders_count: number; revenue: number; payment_states: Record<string, number> };
  };
  items_sold: { product_id: number; product_name: string; size: string; units_sold: number; amount: number }[];
  top_products: { product_id: number; product_name: string; units_sold: number; amount: number }[];
  coupons_used: { code: string; times_used: number; discount_total: number }[];
  returns_and_exchanges: {
    id: number;
    order_number: string;
    request_type: string;
    reason: string;
    status: string;
    refund_amount: number;
    refund_status: string;
  }[];
  low_stock_sizes: { product_id: number; product_name: string; size: string; available_stock: number; reorder_point: number }[];
}

interface CombinedInvoiceItem {
  order_id: number;
  order_number: string;
  invoice_number: string;
  created_at: string | null;
  status: string;
  is_returned?: boolean;
  refund_amount?: number;
  payment_method: string;
  payment_channel: string;
  payment_status: string;
  customer_name: string;
  customer_phone: string;
  discount_amount: number;
  grand_total: number;
}

interface CombinedInvoicesReport {
  date: string;
  from_date: string;
  to_date: string;
  timezone: string;
  summary: {
    invoices_count: number;
    cancelled_count: number;
    total_sales: number;
    total_discounts: number;
    total_refunds: number;
    cod_count: number;
    cod_total: number;
    online_count: number;
    online_total: number;
    grand_total: number;
  };
  invoices: CombinedInvoiceItem[];
  cancelled_orders: {
    order_id: number;
    order_number: string;
    customer_name: string;
    customer_phone: string;
    total_amount: number;
    status: string;
    label: string;
  }[];
}

function todayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export default function AdminDailyReportsPage() {
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIST());
  const [useRange, setUseRange] = useState<boolean>(false);
  const [fromDate, setFromDate] = useState<string>(() => todayIST());
  const [toDate, setToDate] = useState<string>(() => todayIST());
  const [report, setReport] = useState<DailyReport | null>(null);
  const [invoicesReport, setInvoicesReport] = useState<CombinedInvoicesReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isInvoicesLoading, setIsInvoicesLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const buildInvoicesQuery = (d = selectedDate, range = useRange, f = fromDate, t = toDate) => {
    if (range) {
      return `from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`;
    }
    return `date=${encodeURIComponent(d)}`;
  };

  const loadInvoices = async (d = selectedDate, range = useRange, f = fromDate, t = toDate) => {
    setIsInvoicesLoading(true);
    try {
      const q = buildInvoicesQuery(d, range, f, t);
      const invRes = await fetchApi<CombinedInvoicesReport>(`/admin/reports/invoices?${q}`);
      setInvoicesReport(invRes);
    } catch (err: any) {
      setError(err?.message || "Failed to load combined invoices.");
    } finally {
      setIsInvoicesLoading(false);
    }
  };

  const loadReport = async (dateVal = selectedDate) => {
    setIsLoading(true);
    setError(null);
    try {
      const [res, invRes] = await Promise.all([
        fetchApi<DailyReport>(`/admin/reports/daily?date=${encodeURIComponent(dateVal)}`),
        fetchApi<CombinedInvoicesReport>(
          `/admin/reports/invoices?${buildInvoicesQuery(dateVal, useRange, fromDate, toDate)}`
        ),
      ]);
      setReport(res);
      setInvoicesReport(invRes);
    } catch (err: any) {
      setError(err?.message || "Failed to load daily sales report.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport(selectedDate);
  }, []);

  const handleDownloadAllInvoices = async () => {
    const token = getAuthToken();
    const q = buildInvoicesQuery();
    const res = await fetch(`${API_BASE_URL}/admin/reports/invoices/download?${q}&format=pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const label = useRange ? `${fromDate}-to-${toDate}` : selectedDate;
    link.download = `invoices-${label}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintAllInvoices = async () => {
    const token = getAuthToken();
    const q = buildInvoicesQuery();
    const res = await fetch(`${API_BASE_URL}/admin/reports/invoices/download?${q}&format=pdf&inline=true`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const htmlText = await res.text();
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(htmlText);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1500);
      }, 300);
    }
  };

  const handleDownloadCsv = async () => {
    const token = getAuthToken();
    const res = await fetch(
      `${API_BASE_URL}/admin/reports/daily/download?date=${encodeURIComponent(selectedDate)}&format=csv`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
    );
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sales-report-${selectedDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5 print:border-0">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2.5">
              <Calendar className="w-7 h-7 text-emerald-600" />
              <span>One-Day Sales Report</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Day boundaries use India Standard Time (Asia/Kolkata).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                loadReport(e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
            />
            <button
              type="button"
              onClick={() => {
                const t = todayIST();
                setSelectedDate(t);
                loadReport(t);
              }}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => loadReport(selectedDate)}
              className="px-3 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!report}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!report}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}

        {isLoading && !report ? (
          <div className="p-12 flex items-center justify-center text-slate-500 text-sm gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Loading sales report...</span>
          </div>
        ) : report ? (
          <div className="space-y-6">
            {report.orders_count === 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>No sales were recorded on {report.date} (IST). All sales totals below are ₹0.</span>
              </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
                <div className="text-xs text-slate-500 flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5" /> Orders Placed</div>
                <div className="text-3xl font-bold text-slate-900 mt-1">{report.orders_count}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Delivered: {report.status_breakdown.Delivered || 0} • Cancelled: {report.status_breakdown.Cancelled || 0}
                </div>
              </div>

              <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 shadow-2xs">
                <div className="text-xs text-emerald-800 flex items-center gap-1"><IndianRupee className="w-3.5 h-3.5" /> Net Revenue</div>
                <div className="text-3xl font-bold text-emerald-800 mt-1">
                  ₹{report.revenue.net_revenue.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-emerald-700 mt-1">
                  Gross: ₹{report.revenue.gross_sales.toLocaleString("en-IN")} • Disc: -₹{report.revenue.coupon_discounts.toLocaleString("en-IN")} • Ref: -₹{report.revenue.refunds_issued.toLocaleString("en-IN")}
                </div>
              </div>

              <div className="bg-orange-50 rounded-2xl border border-orange-200 p-5 shadow-2xs">
                <div className="text-xs text-orange-800">COD Orders ({report.payment_breakdown.cod.orders_count})</div>
                <div className="text-2xl font-bold text-orange-800 mt-1">
                  ₹{report.payment_breakdown.cod.revenue.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-orange-700 mt-1">
                  {Object.entries(report.payment_breakdown.cod.payment_states).map(([k, v]) => `${k}: ${v}`).join(" • ") || "No COD orders"}
                </div>
              </div>

              <div className="bg-violet-50 rounded-2xl border border-violet-200 p-5 shadow-2xs">
                <div className="text-xs text-violet-800">Online / UPI ({report.payment_breakdown.online.orders_count})</div>
                <div className="text-2xl font-bold text-violet-800 mt-1">
                  ₹{report.payment_breakdown.online.revenue.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-violet-700 mt-1">
                  {Object.entries(report.payment_breakdown.online.payment_states).map(([k, v]) => `${k}: ${v}`).join(" • ") || "No Online orders"}
                </div>
              </div>
            </div>

            {/* Status Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
              <h3 className="font-serif text-base font-bold text-slate-900 mb-3">Order Status Breakdown</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-xs">
                {Object.entries(report.status_breakdown).map(([st, cnt]) => (
                  <div key={st} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 font-medium">{st}</div>
                    <div className="text-lg font-bold text-slate-900">{cnt}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Items Sold & Top 5 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3 overflow-x-auto">
                <h3 className="font-serif text-base font-bold text-slate-900">Items Sold by Product &amp; Size</h3>
                {report.items_sold.length === 0 ? (
                  <p className="text-xs text-slate-500">No items sold on {report.date}.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Product</th>
                        <th className="py-2 px-3">Size</th>
                        <th className="py-2 px-3 text-right">Units</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.items_sold.map((it, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-semibold text-slate-900">{it.product_name}</td>
                          <td className="py-2 px-3">{it.size}</td>
                          <td className="py-2 px-3 text-right font-mono">{it.units_sold}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold">₹{it.amount.toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Top 5 Products</h3>
                {report.top_products.length === 0 ? (
                  <p className="text-xs text-slate-500">No product sales on {report.date}.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {report.top_products.map((tp, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 truncate">#{idx + 1} {tp.product_name}</span>
                        <span className="font-mono font-bold text-emerald-700 shrink-0">{tp.units_sold}u • ₹{tp.amount.toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Coupons, Returns, Low Stock */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Coupons Used</h3>
                {report.coupons_used.length === 0 ? (
                  <p className="text-xs text-slate-500">No coupons used on {report.date}.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {report.coupons_used.map((c) => (
                      <div key={c.code} className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                        <span className="font-mono font-bold text-emerald-900">{c.code}</span>
                        <span className="text-emerald-800">{c.times_used}× • -₹{c.discount_total.toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Returns &amp; Exchanges</h3>
                {report.returns_and_exchanges.length === 0 ? (
                  <p className="text-xs text-slate-500">None requested on {report.date}.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {report.returns_and_exchanges.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                        <div className="font-bold text-slate-900">#{r.order_number} ({r.request_type}) • {r.status}</div>
                        <div className="text-slate-600">{r.reason}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Low-Stock Sizes Now</h3>
                {report.low_stock_sizes.length === 0 ? (
                  <p className="text-xs text-emerald-700 font-semibold">All sizes are above reorder point.</p>
                ) : (
                  <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
                    {report.low_stock_sizes.map((ls, idx) => (
                      <div key={idx} className="p-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 truncate">{ls.product_name} ({ls.size})</span>
                        <span className="font-mono font-bold text-amber-800 shrink-0">{ls.available_stock} left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Combined Invoices Section */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4 print:hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-600" />
                    <span>Combined Invoices ({invoicesReport?.date || selectedDate})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cover summary page followed by one invoice per page. Cancelled orders are excluded from sales invoices.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1.5 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useRange}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseRange(checked);
                        loadInvoices(selectedDate, checked, fromDate, toDate);
                      }}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Date range</span>
                  </label>

                  {useRange && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => {
                          setFromDate(e.target.value);
                          loadInvoices(selectedDate, true, e.target.value, toDate);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                      />
                      <span className="text-slate-500 font-semibold">to</span>
                      <input
                        type="date"
                        value={toDate}
                        onChange={(e) => {
                          setToDate(e.target.value);
                          loadInvoices(selectedDate, true, fromDate, e.target.value);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadAllInvoices}
                    disabled={!invoicesReport || isInvoicesLoading}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download all invoices</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintAllInvoices}
                    disabled={!invoicesReport || isInvoicesLoading}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print all invoices</span>
                  </button>
                </div>
              </div>

              {isInvoicesLoading ? (
                <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  <span>Loading invoices...</span>
                </div>
              ) : invoicesReport && invoicesReport.invoices.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>No sales on this date.</span>
                </div>
              ) : invoicesReport ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-semibold">Invoices</div>
                      <div className="text-base font-extrabold text-slate-900 mt-0.5">{invoicesReport.summary.invoices_count}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-semibold">Total Sales</div>
                      <div className="text-base font-extrabold text-slate-900 mt-0.5">₹{invoicesReport.summary.total_sales.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-semibold">Discounts</div>
                      <div className="text-base font-extrabold text-emerald-700 mt-0.5">-₹{invoicesReport.summary.total_discounts.toLocaleString("en-IN")}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-semibold">COD / Online</div>
                      <div className="text-xs font-bold text-slate-900 mt-1">
                        ₹{invoicesReport.summary.cod_total.toLocaleString("en-IN")} / ₹{invoicesReport.summary.online_total.toLocaleString("en-IN")}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-emerald-800 font-semibold">Grand Total</div>
                      <div className="text-base font-extrabold text-emerald-900 mt-0.5">₹{invoicesReport.summary.grand_total.toLocaleString("en-IN")}</div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 border-b border-slate-200">
                          <th className="py-2 pr-3">Invoice #</th>
                          <th className="py-2 pr-3">Customer</th>
                          <th className="py-2 pr-3">Payment</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3 text-right">Amount</th>
                          <th className="py-2 text-right">Open</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoicesReport.invoices.map((inv) => (
                          <tr key={inv.order_id} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">{inv.invoice_number}</td>
                            <td className="py-2.5 pr-3 text-slate-800">{inv.customer_name}</td>
                            <td className="py-2.5 pr-3">
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold">
                                {inv.payment_channel}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3">
                              {inv.is_returned ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                                  Returned (Refund ₹{(inv.refund_amount || 0).toLocaleString("en-IN")})
                                </span>
                              ) : (
                                <span className="text-slate-700 font-medium">{inv.status}</span>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                              ₹{inv.grand_total.toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 text-right">
                              <Link
                                href={`/admin/invoices/${inv.order_id}`}
                                className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-bold"
                              >
                                <span>View</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {invoicesReport && invoicesReport.cancelled_orders.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700 mb-2">
                    Cancelled (no invoice)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {invoicesReport.cancelled_orders.map((c) => (
                      <div key={c.order_id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                        <span className="font-semibold text-rose-900">#{c.order_number} • {c.customer_name}</span>
                        <span className="font-mono font-bold text-rose-800">₹{c.total_amount.toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </AdminLayout>
  );
}
