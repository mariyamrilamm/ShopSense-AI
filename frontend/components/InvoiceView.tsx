"use client";

import React from "react";
import { Printer, ArrowLeft, Ban } from "lucide-react";
import { formatISTDateTime } from "@/lib/time";

export interface InvoiceItem {
  product_name: string;
  size: string;
  color?: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface InvoiceData {
  order_id: number;
  order_number: string;
  invoice_number: string;
  created_at: string | null;
  status: string;
  is_cancelled: boolean;
  payment_method: string;
  payment_status: string;
  delivery_estimate: string;
  customer_name: string;
  customer_phone: string;
  shipping_address?: {
    name?: string;
    phone?: string;
    address?: string;
    pincode?: string;
  };
  shop: {
    shop_name: string;
    shop_address: string;
    shop_phone: string;
    gst_number?: string;
  };
  items: InvoiceItem[];
  subtotal: number;
  coupon_code?: string | null;
  discount_amount?: number;
  delivery_charge: number;
  grand_total: number;
}

interface InvoiceViewProps {
  invoice: InvoiceData;
  backHref: string;
  backLabel?: string;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  invoice,
  backHref,
  backLabel = "Back",
}) => {
  const addrParts = [
    invoice.shipping_address?.address,
    invoice.shipping_address?.pincode ? `Pincode: ${invoice.shipping_address.pincode}` : "",
  ].filter(Boolean);

  return (
    <div className="max-w-3xl mx-auto py-6 px-4 print:p-0 print:max-w-none">
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 print:hidden">
        <a
          href={backHref}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#008069] hover:bg-[#00705b] text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print / Save as PDF</span>
        </button>
      </div>

      {/* Printable Invoice Sheet */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 text-slate-900 print:border-0 print:shadow-none print:rounded-none print:p-2">
        {/* Header: Shop Info + Invoice Metadata */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <h1 className="font-serif text-2xl font-bold text-slate-900">
              {invoice.shop.shop_name}
            </h1>
            {invoice.shop.shop_address && (
              <p className="text-xs text-slate-600 whitespace-pre-line max-w-sm">
                {invoice.shop.shop_address}
              </p>
            )}
            {invoice.shop.shop_phone && (
              <p className="text-xs text-slate-600">Phone: {invoice.shop.shop_phone}</p>
            )}
            {invoice.shop.gst_number && (
              <p className="text-xs font-mono font-semibold text-slate-700">
                GSTIN: {invoice.shop.gst_number}
              </p>
            )}
          </div>

          <div className="sm:text-right space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tax / Retail Invoice
              </span>
              {invoice.is_cancelled && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-extrabold uppercase">
                  <Ban className="w-3 h-3" /> Cancelled
                </span>
              )}
            </div>
            <div className="font-mono text-base font-extrabold text-slate-900">
              {invoice.invoice_number}
            </div>
            <div className="text-xs text-slate-600">
              Order: <span className="font-mono font-semibold">#{invoice.order_number}</span>
            </div>
            <div className="text-xs text-slate-600">
              Date (IST):{" "}
              <span className="font-medium text-slate-800">
                {invoice.created_at ? formatISTDateTime(invoice.created_at) : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Customer & Order Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200 print:bg-white">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Billed &amp; Shipped To
            </div>
            <div className="text-sm font-bold text-slate-900">{invoice.customer_name}</div>
            {invoice.customer_phone && (
              <div className="text-xs text-slate-700">Phone: {invoice.customer_phone}</div>
            )}
            {addrParts.length > 0 && (
              <div className="text-xs text-slate-600">{addrParts.join(", ")}</div>
            )}
          </div>

          <div className="space-y-1 sm:text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Payment &amp; Delivery
            </div>
            <div className="text-xs text-slate-700">
              Payment Mode:{" "}
              <span className="font-bold uppercase text-slate-900">
                {invoice.payment_method}
              </span>
            </div>
            <div className="text-xs text-slate-700">
              Payment Status:{" "}
              <span className="font-bold capitalize text-slate-900">
                {invoice.payment_status.replace(/_/g, " ")}
              </span>
            </div>
            <div className="text-xs text-slate-700">
              Order Status:{" "}
              <span className={`font-bold ${invoice.is_cancelled ? "text-rose-700" : "text-emerald-700"}`}>
                {invoice.is_cancelled ? "Cancelled" : invoice.status}
              </span>
            </div>
            <div className="text-xs text-slate-700">
              Delivery Estimate:{" "}
              <span className="font-semibold text-slate-900">{invoice.delivery_estimate}</span>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-100 border-b border-slate-200 text-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-bold">Item</th>
                <th className="py-2.5 px-3 font-bold">Size</th>
                <th className="py-2.5 px-3 font-bold text-right">Qty</th>
                <th className="py-2.5 px-3 font-bold text-right">Price</th>
                <th className="py-2.5 px-3 font-bold text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {item.product_name}
                    {item.color ? <span className="text-xs text-slate-500 font-normal"> ({item.color})</span> : null}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{item.size}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{item.quantity}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    ₹{item.unit_price.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    ₹{item.line_total.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-full sm:w-72 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Items Subtotal</span>
              <span className="font-mono">₹{invoice.subtotal.toLocaleString("en-IN")}</span>
            </div>
            {invoice.discount_amount && invoice.discount_amount > 0 ? (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Coupon Discount {invoice.coupon_code ? `(${invoice.coupon_code})` : ""}</span>
                <span className="font-mono">-₹{invoice.discount_amount.toLocaleString("en-IN")}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Charge</span>
              <span className="font-mono">
                {invoice.delivery_charge > 0
                  ? `₹${invoice.delivery_charge.toLocaleString("en-IN")}`
                  : "Free"}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span className="font-mono">₹{invoice.grand_total.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Footer Thank-you */}
        <div className="pt-4 border-t border-slate-200 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-800">
            Thank you for shopping with {invoice.shop.shop_name}!
          </p>
          <p className="text-xs text-slate-500">
            This is a computer-generated digital invoice.
          </p>
        </div>
      </div>
    </div>
  );
};
