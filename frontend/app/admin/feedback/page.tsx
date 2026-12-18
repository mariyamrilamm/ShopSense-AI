"use client";

import React, { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { BarChart3, Download, RefreshCw, AlertTriangle, ThumbsUp, ThumbsDown, Minus } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface FeedbackReport {
  generated_at: string;
  total_reviews: number;
  sample_reviews_count: number;
  real_reviews_count: number;
  includes_sample_data: boolean;
  sample_data_note: string;
  total_returns: number;
  themes: { theme: string; total_mentions: number; negative_mentions: number }[];
  sentiment: { positive: number; neutral: number; negative: number };
  top_complaints_by_product: {
    product_id: number | null;
    product_name: string;
    complaint_count: number;
    top_themes: string[];
  }[];
  top_complaints_by_size: { size: string; complaint_count: number }[];
  prioritised_actions: { priority: number; theme: string; negative_mentions: number; action: string }[];
}

export default function AdminFeedbackPage() {
  const [report, setReport] = useState<FeedbackReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadReport = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<FeedbackReport>("/admin/feedback-report");
      setReport(res);
    } catch (err) {
      console.error("Failed to load feedback report:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shopsense-feedback-report.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    const lines = [
      "Section,Item,Count,Details",
      `Summary,Total Reviews,${report.total_reviews},"${report.sample_data_note.replace(/"/g, '""')}"`,
      `Summary,Total Returns,${report.total_returns},""`,
      `Sentiment,Positive,${report.sentiment.positive},""`,
      `Sentiment,Neutral,${report.sentiment.neutral},""`,
      `Sentiment,Negative,${report.sentiment.negative},""`,
      ...report.themes.map((t) => `Theme,"${t.theme}",${t.total_mentions},"Negative: ${t.negative_mentions}"`),
      ...report.top_complaints_by_product.map((p) => `Product Complaint,"${p.product_name.replace(/"/g, '""')}",${p.complaint_count},"${p.top_themes.join(", ")}"`),
      ...report.top_complaints_by_size.map((s) => `Size Complaint,"${s.size}",${s.complaint_count},""`),
      ...report.prioritised_actions.map((a) => `Action P${a.priority},"${a.theme}",${a.negative_mentions},"${a.action.replace(/"/g, '""')}"`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shopsense-feedback-report.csv";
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
              <BarChart3 className="w-7 h-7 text-emerald-600" />
              <span>Feedback Analysis Report</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Themes, sentiment, and prioritised actions grouped from customer reviews and return reasons.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadReport}
              className="px-3.5 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
              <span>Generate Report</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!report}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={!report}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {isLoading && !report ? (
          <div className="p-12 flex items-center justify-center text-slate-500 text-sm gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Generating report...</span>
          </div>
        ) : report ? (
          <div className="space-y-6">
            {report.includes_sample_data && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Sample Data Notice: {report.sample_data_note}</span>
              </div>
            )}

            {/* Sentiment Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs text-slate-500">Total Inputs</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {report.total_reviews + report.total_returns}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {report.total_reviews} reviews • {report.total_returns} returns
                </div>
              </div>
              <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4 shadow-2xs">
                <div className="text-xs text-emerald-800 flex items-center gap-1"><ThumbsUp className="w-3.5 h-3.5" /> Positive</div>
                <div className="text-2xl font-bold text-emerald-800 mt-1">{report.sentiment.positive}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs text-slate-700 flex items-center gap-1"><Minus className="w-3.5 h-3.5" /> Neutral</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">{report.sentiment.neutral}</div>
              </div>
              <div className="bg-rose-50 rounded-2xl border border-rose-200 p-4 shadow-2xs">
                <div className="text-xs text-rose-800 flex items-center gap-1"><ThumbsDown className="w-3.5 h-3.5" /> Negative</div>
                <div className="text-2xl font-bold text-rose-800 mt-1">{report.sentiment.negative}</div>
              </div>
            </div>

            {/* Prioritised Actions */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
              <h3 className="font-serif text-base font-bold text-slate-900">Prioritised Actions to Increase Sales</h3>
              <div className="space-y-2">
                {report.prioritised_actions.map((act) => (
                  <div key={act.priority} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold shrink-0">
                      P{act.priority}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 uppercase">{act.theme} ({act.negative_mentions} negative)</div>
                      <div className="text-slate-700 mt-0.5">{act.action}</div>
                    </div>
                  </div>
                ))}
                {report.prioritised_actions.length === 0 && (
                  <p className="text-xs text-slate-500">No negative complaints recorded yet.</p>
                )}
              </div>
            </div>

            {/* Themes & Top Complaints */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Themes</h3>
                <div className="space-y-2 text-xs">
                  {report.themes.map((t) => (
                    <div key={t.theme} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                      <span className="font-bold uppercase text-slate-800">{t.theme}</span>
                      <span className="text-slate-600">
                        {t.total_mentions} total ({t.negative_mentions} neg)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Top Complaints by Product</h3>
                <div className="space-y-2 text-xs">
                  {report.top_complaints_by_product.map((p, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-rose-50/50 border border-rose-100 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">{p.product_name}</div>
                        <div className="text-[11px] text-slate-500">{p.top_themes.join(", ")}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                        {p.complaint_count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                <h3 className="font-serif text-base font-bold text-slate-900">Top Complaints by Size</h3>
                <div className="space-y-2 text-xs">
                  {report.top_complaints_by_size.map((s) => (
                    <div key={s.size} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                      <span className="font-bold text-slate-900">Size {s.size}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                        {s.complaint_count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AdminLayout>
  );
}
