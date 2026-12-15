"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { InvoiceView, InvoiceData } from "@/components/InvoiceView";

export default function CustomerInvoicePage() {
  const params = useParams();
  const orderId = params?.orderId as string;
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;
    setIsLoading(true);
    fetchApi<InvoiceData>(`/orders/${orderId}/invoice`)
      .then((data) => {
        setInvoice(data);
        setError(null);
      })
      .catch((err: any) => {
        setError(err?.message || "Could not load invoice. Please sign in to view your own invoice.");
      })
      .finally(() => setIsLoading(false));
  }, [orderId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#008069]" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center space-y-4 shadow-sm">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="font-serif text-lg font-bold text-slate-900">Invoice Unavailable</h2>
          <p className="text-sm text-slate-600">{error || "Invoice not found."}</p>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#008069] text-white text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Chat</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <InvoiceView invoice={invoice} backHref="/" backLabel="Back to Chat" />
    </div>
  );
}
