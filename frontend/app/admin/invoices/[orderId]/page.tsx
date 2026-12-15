"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { fetchApi } from "@/lib/api";
import { InvoiceView, InvoiceData } from "@/components/InvoiceView";

export default function AdminInvoiceDetailPage() {
  const params = useParams();
  const orderId = params?.orderId as string;
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    setIsLoading(true);
    fetchApi<InvoiceData>(`/admin/invoices/${orderId}`)
      .then((data) => {
        setInvoice(data);
        setError(null);
      })
      .catch((err: any) => {
        setError(err?.message || "Failed to load invoice.");
      })
      .finally(() => setIsLoading(false));
  }, [orderId]);

  return (
    <AdminLayout>
      {isLoading ? (
        <div className="py-16 flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : error || !invoice ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md mx-auto text-center space-y-3">
          <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
          <p className="text-sm text-slate-700 font-semibold">{error || "Invoice not found."}</p>
          <a
            href="/admin/invoices"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sales Invoices</span>
          </a>
        </div>
      ) : (
        <InvoiceView invoice={invoice} backHref="/admin/invoices" backLabel="Back to Sales Invoices" />
      )}
    </AdminLayout>
  );
}
