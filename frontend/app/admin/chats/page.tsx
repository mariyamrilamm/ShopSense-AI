"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { MessageSquare, RefreshCw, User, Calendar, Clock, Sparkles, ShoppingBag, Eye } from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminChatsPage() {
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConv, setSelectedConv] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
              <span>Customer Chat Transcripts</span>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-sans px-2.5 py-0.5 rounded-full font-bold">
                WhatsApp Live
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Review every customer conversation, inbound Instagram inquiry, and AI product recommendation with exact timestamps.
            </p>
          </div>

          <button
            onClick={loadChats}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand-500 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh Chats</span>
          </button>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Conversation List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col h-[650px]">
            <div className="p-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Active Sessions ({conversations.length})
              </span>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {conversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No customer conversations recorded yet.
                </div>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConv(conv)}
                    className={`w-full text-left p-4 hover:bg-slate-50 transition-all flex flex-col gap-1.5 ${
                      selectedConv?.id === conv.id ? "bg-brand-50/50 border-l-4 border-brand-500" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{conv.user_name}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {conv.messages?.length || 0} msgs
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 line-clamp-1 font-mono">
                      Session: {conv.session_id}
                    </div>

                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{conv.updated_at || conv.created_at || "Recent"}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Conversation Viewer */}
          <div className="lg:col-span-2 bg-[#efeae2] rounded-2xl border border-slate-300 shadow-2xs overflow-hidden flex flex-col h-[650px]">
            {selectedConv ? (
              <>
                {/* WhatsApp-Style Chat Viewer Header */}
                <div className="bg-[#008069] text-white p-3.5 flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
                      {selectedConv.user_name?.charAt(0) || "C"}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold leading-tight">{selectedConv.user_name}</h4>
                      <p className="text-[10px] text-emerald-100 font-mono">
                        Session: {selectedConv.session_id}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[10px] text-emerald-100 font-mono">
                    Updated: {selectedConv.updated_at}
                  </div>
                </div>

                {/* Messages Transcript Scroll Area */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
                  {selectedConv.messages?.map((msg: any, idx: number) => (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col ${
                        msg.role === "customer" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl p-3 shadow-2xs text-xs ${
                          msg.role === "customer"
                            ? "bg-[#d9fdd3] text-slate-900 rounded-tr-xs"
                            : "bg-white text-slate-900 rounded-tl-xs"
                        }`}
                      >
                        <div className="font-bold text-[10px] uppercase tracking-wider mb-1 text-slate-500 flex items-center justify-between gap-3">
                          <span>{msg.role === "customer" ? "Customer" : "ShopSense Assistant"}</span>
                          <span className="font-mono text-[9px] text-slate-400">
                            {msg.created_at ? msg.created_at.slice(11, 19) : ""}
                          </span>
                        </div>

                        <div className="whitespace-pre-line leading-relaxed font-sans">
                          {msg.content}
                        </div>

                        {/* Product Recommendations Metadata if available */}
                        {msg.metadata?.product_ids && msg.metadata.product_ids.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[10px] text-brand-600 font-medium">
                            <ShoppingBag className="w-3 h-3" />
                            <span>Recommended {msg.metadata.product_ids.length} products to customer</span>
                          </div>
                        )}
                      </div>

                      <span className="text-[9px] text-slate-400 mt-0.5 px-1 font-mono">
                        {msg.created_at}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center text-xs">
                Select a conversation on the left to inspect its messages and timestamps.
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
