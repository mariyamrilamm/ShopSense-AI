"use client";

import React, { useState, useEffect, useRef } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { MessageSquare, RefreshCw, User, Calendar, Clock, ShoppingBag, ArrowRight } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { formatISTTime, formatISTDateTime } from "@/lib/time";

export default function AdminChatsPage() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadChats = async () => {
    setIsLoading(true);
    try {
      const data = await fetchApi<any[]>("/admin/chats");
      setConversations(data || []);
      if (data && data.length > 0 && !selectedConv) {
        setSelectedConv(data[0]);
      } else if (selectedConv) {
        const found = data?.find((c) => c.id === selectedConv.id);
        if (found) setSelectedConv(found);
      }
    } catch (err) {
      console.error("Failed to load customer chats:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadChats();
  }, []);

  const handleSelectConv = (conv: any) => {
    setSelectedConv(conv);
    // Smooth scroll to the viewer on screens where stacked
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setTimeout(() => {
        transcriptRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Customer Chats
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Review every customer conversation with timestamps.
            </p>
          </div>

          <button
            type="button"
            onClick={loadChats}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs self-start cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh Chats</span>
          </button>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Conversation List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col h-[720px]">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Conversations ({conversations.length})
              </span>
              <span className="text-xs text-slate-500">
                Click any chat to view
              </span>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {conversations.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isLoading ? "Loading customer conversations..." : "No customer conversations recorded yet."}
                </div>
              ) : (
                conversations.map((conv) => {
                  const isSelected = selectedConv?.id === conv.id;
                  return (
                    <button
                      type="button"
                      key={conv.id}
                      onClick={() => handleSelectConv(conv)}
                      className={`w-full text-left p-4 hover:bg-slate-50 transition-all flex flex-col gap-2 cursor-pointer ${
                        isSelected ? "bg-emerald-50/70 border-l-4 border-emerald-600 shadow-2xs" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-2 truncate">
                          <User className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="truncate">{conv.user_name || "Customer"}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {conv.summary_path && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                conv.summary_path === "ai"
                                  ? "bg-purple-100 text-purple-800 border border-purple-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-300"
                              }`}
                            >
                              {conv.summary_path === "ai" ? "AI" : "Rules"}
                            </span>
                          )}
                          <span className="text-xs text-slate-500 font-medium">
                            {conv.messages?.length || 0} msgs
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono text-slate-600 truncate max-w-[160px]">
                          {conv.session_id}
                        </span>
                        <span className="flex items-center gap-1 text-slate-500 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{conv.updated_at || conv.date ? formatISTDateTime(conv.updated_at || conv.date) : "Recent"}</span>
                        </span>
                      </div>

                      {isSelected && (
                        <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 mt-0.5">
                          <span>Active conversation</span>
                          <ArrowRight className="w-3 h-3" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Conversation Viewer */}
          <div
            ref={transcriptRef}
            className="lg:col-span-2 bg-slate-100/70 rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col h-[720px]"
          >
            {selectedConv ? (
              <>
                {/* Chat Viewer Header */}
                <div className="bg-white border-b border-slate-200 p-4 flex items-center justify-between shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
                      {selectedConv.user_name?.charAt(0) || "C"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 leading-tight">
                          {selectedConv.user_name || "Customer"}
                        </h4>
                        {selectedConv.summary_path && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              selectedConv.summary_path === "ai"
                                ? "bg-purple-100 text-purple-800 border border-purple-200"
                                : "bg-slate-100 text-slate-700 border border-slate-300"
                            }`}
                          >
                            {selectedConv.summary_path === "ai" ? "AI (Gemini)" : "Rules"}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Session: {selectedConv.session_id} • {selectedConv.messages?.length || 0} messages
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-500 font-medium">
                    {selectedConv.updated_at || selectedConv.date ? formatISTDateTime(selectedConv.updated_at || selectedConv.date) : ""}
                  </div>
                </div>

                {/* Messages Transcript Scroll Area */}
                <div className="flex-1 p-5 overflow-y-auto space-y-4">
                  {!selectedConv.messages || selectedConv.messages.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No messages recorded for this conversation.
                    </div>
                  ) : (
                    selectedConv.messages.map((msg: any, idx: number) => {
                      const isCustomer = msg.role === "customer";
                      const isAi = msg.metadata?.path === "ai" || msg.path === "ai";
                      return (
                        <div
                          key={msg.id || idx}
                          className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl p-4 shadow-sm text-sm ${
                              isCustomer
                                ? "bg-emerald-700 text-white rounded-tr-xs"
                                : "bg-white text-slate-900 border border-slate-200 rounded-tl-xs"
                            }`}
                          >
                            <div
                              className={`font-bold text-xs uppercase tracking-wider mb-1.5 flex items-center justify-between gap-3 ${
                                isCustomer ? "text-emerald-100" : "text-slate-600"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span>{isCustomer ? "Customer" : "ShopSense Assistant"}</span>
                                {!isCustomer && (
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                      isAi
                                        ? "bg-purple-100 text-purple-800 border border-purple-200"
                                        : "bg-slate-100 text-slate-700 border border-slate-300"
                                    }`}
                                  >
                                    {isAi ? "AI (Gemini)" : "Rules"}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`font-mono text-xs ${
                                  isCustomer ? "text-emerald-200" : "text-slate-500"
                                }`}
                              >
                                {msg.created_at ? formatISTTime(msg.created_at) : ""}
                              </span>
                            </div>

                            <div className="whitespace-pre-line leading-relaxed font-sans text-sm">
                              {msg.content}
                            </div>

                            {/* Product Recommendations Metadata if available */}
                            {msg.metadata?.product_ids && msg.metadata.product_ids.length > 0 && (
                              <div
                                className={`mt-2.5 pt-2.5 border-t flex items-center gap-2 text-xs font-medium ${
                                  isCustomer
                                    ? "border-emerald-600 text-emerald-100"
                                    : "border-slate-100 text-slate-700"
                                }`}
                              >
                                <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Recommended {msg.metadata.product_ids.length} product(s) to customer</span>
                              </div>
                            )}
                          </div>

                          <span className="text-xs text-slate-500 mt-1 px-1 font-mono">
                            {msg.created_at ? formatISTDateTime(msg.created_at) : ""}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center text-sm">
                Select a conversation on the left to inspect its messages and timestamps.
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
