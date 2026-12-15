"use client";

import React, { useEffect, useState } from "react";
import { Receipt, Download, Printer, RefreshCw, Calendar } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { fetchApi } from "@/lib/api";
import { formatISTDateTime } from "@/lib/time";

interface SalesInvoiceRow {
  order_id: number;
  order_number: string;
  invoice_number: string;
  created_at: string | null;
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  delivery_charge: number;
  status: string;
  payment_method: string;
  payment_status: string;
}

export default function AdminSalesInvoicesPage() {
  const [invoices, setInvoices] = useState<SalesInvoiceRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadInvoices = async (start = startDate, end = endDate) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (start) params.set("start_date", start);
      if (end) params.set("end_date", end);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetchApi<{ total: number; invoices: SalesInvoiceRow[] }>(`/admin/invoices${qs}`);
      setInvoices(res?.invoices || []);
    } catch (err) {
      console.error("Failed to load sales invoices:", err);
      setInvoices([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const handleDownloadCsv = () => {
    const header = "Invoice Number,Order Number,Date (IST),Customer Name,Phone,Amount (INR),Status,Payment Mode,Payment Status";
    const lines = invoices.map((inv) => {
      const dt = inv.created_at ? formatISTDateTime(inv.created_at) : "";
      const escape = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
      return [
        escape(inv.invoice_number),
        escape(inv.order_number),
        escape(dt),
        escape(inv.customer_name),
        escape(inv.customer_phone),
        inv.total_amount.toFixed(2),
        escape(inv.status),
        escape(inv.payment_method.toUpperCase()),
        escape(inv.payment_status),
      ].join(",");
    });
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sales-invoices${startDate || endDate ? `-${startDate || "start"}-to-${endDate || "end"}` : ""}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2.5">
              <Receipt className="w-7 h-7 text-emerald-600" />
              <span>Sales Invoices</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              View, filter, print, or export customer invoices.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={invoices.length === 0}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* Date Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-end gap-3 shadow-2xs">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={() => loadInvoices(startDate, endDate)}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Apply Filter
          </button>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
                loadInvoices("", "");
              }}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Clear
            </button>
          )}
          <div className="ml-auto text-xs font-semibold text-slate-500">
            Showing {invoices.length} invoice(s)
          </div>
        </div>

        {/* Invoices Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="p-10 flex items-center justify-center text-slate-500 text-sm gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Loading invoices...</span>
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              No invoices found for the selected dates.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="py-3 px-4 font-bold">Invoice #</th>
                    <th className="py-3 px-4 font-bold">Date (IST)</th>
                    <th className="py-3 px-4 font-bold">Customer</th>
                    <th className="py-3 px-4 font-bold">Amount</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                    <th className="py-3 px-4 font-bold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => {
                    const isCancelled = inv.status.toLowerCase().includes("cancel");
                    return (
                      <tr key={inv.order_id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {inv.invoice_number}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {inv.created_at ? formatISTDateTime(inv.created_at) : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{inv.customer_name}</div>
                          <div className="text-xs text-slate-500">{inv.customer_phone}</div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                          ₹{inv.total_amount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              isCancelled
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {isCancelled ? "Cancelled" : inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <a
                            href={`/admin/invoices/${inv.order_id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>View / Print</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
