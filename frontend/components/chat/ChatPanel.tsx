"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, Send, Minimize2, Maximize2, X, RotateCcw, 
  ShoppingBag, Wand2, Eye, Check, ChevronRight 
} from "lucide-react";
import { fetchApi, getSessionId } from "@/lib/api";
import { useCart } from "@/lib/cartContext";
import { ProductType } from "@/components/store/ProductCard";

interface ChatMessage {
  id?: string | number;
  role: "customer" | "assistant";
  content: string;
  suggested_products?: ProductType[];
  styling_advice?: string;
  created_at?: string;
}

interface ChatPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onViewProductDetails?: (product: ProductType) => void;
  onLaunchTryOn?: (product: ProductType) => void;
  onFilterStorefront?: (filters: any) => void;
}

const QUICK_SUGGESTIONS = [
  "Birthday dresses under ₹2,000",
  "Wedding outfits",
  "College outfits",
  "Baby pink dresses",
  "Trending fashion",
  "Suggest a complete outfit"
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  isOpen,
  onClose,
  onViewProductDetails,
  onLaunchTryOn,
  onFilterStorefront,
}) => {
  const { addToCart } = useCart();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [addedItemIds, setAddedItemIds] = useState<number[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize with exact welcome message
  useEffect(() => {
    const sessionId = getSessionId();
    // Load chat history or set initial welcome
    fetchApi<{ messages: any[] }>(`/chat/history/${sessionId}`)
      .then((res) => {
        if (res.messages && res.messages.length > 0) {
          const loaded: ChatMessage[] = res.messages.map((m) => ({
            role: m.role as "customer" | "assistant",
            content: m.content,
            suggested_products: m.metadata?.product_ids ? [] : undefined,
            styling_advice: m.metadata?.styling_advice,
            created_at: m.created_at,
          }));
          setMessages(loaded);
        } else {
          setMessages([
            {
              role: "assistant",
              content:
                "Hi there! I'm your personal fashion assistant. Tell me what you're looking for, and I'll help you find the perfect outfit!",
            },
          ]);
        }
      })
      .catch(() => {
        setMessages([
          {
            role: "assistant",
            content:
              "Hi there! I'm your personal fashion assistant. Tell me what you're looking for, and I'll help you find the perfect outfit!",
          },
        ]);
      });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = { role: "customer", content: text };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputText("");
    setIsLoading(true);

    try {
      const sessionId = getSessionId();
      const res = await fetchApi<{
        role: "assistant";
        content: string;
        suggested_products: ProductType[];
        styling_advice?: string;
      }>("/chat/message", {
        method: "POST",
        body: JSON.stringify({ message: text, session_id: sessionId }),
      });

      const aiMsg: ChatMessage = {
        role: "assistant",
        content: res.content,
        suggested_products: res.suggested_products,
        styling_advice: res.styling_advice,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "I'm momentarily recalibrating our styling models. Please try sending your fashion query once more!",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddProduct = async (prodId: number) => {
    await addToCart(prodId, undefined, 1);
    setAddedItemIds((prev) => [...prev, prodId]);
    setTimeout(() => {
      setAddedItemIds((prev) => prev.filter((id) => id !== prodId));
    }, 2500);
  };

  const handleResetChat = () => {
    setMessages([
      {
        role: "assistant",
        content:
          "Hi there! I'm your personal fashion assistant. Tell me what you're looking for, and I'll help you find the perfect outfit!",
      },
    ]);
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed lg:sticky top-20 right-0 z-50 lg:z-30 w-full lg:w-[420px] xl:w-[460px] h-[calc(100vh-5rem)] flex flex-col bg-white border-l border-brand-200/80 shadow-2xl transition-all duration-300 ${
        isMinimized ? "h-14 overflow-hidden" : ""
      }`}
    >
      {/* Chat Header */}
      <div className="bg-gradient-to-r from-brand-500 via-brand-600 to-pink-500 text-white p-4 flex items-center justify-between shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-inner">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold tracking-tight">ShopSense AI</h3>
            <p className="text-[11px] text-brand-100 font-medium">Your Personal Fashion Assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-white/90">
          <button
            onClick={handleResetChat}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
            title="Reset Conversation"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
            title={isMinimized ? "Expand Chat" : "Minimize Chat"}
          >
            {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/10 rounded-lg transition-colors lg:hidden"
            title="Close Chat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Scrollable Conversation Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-brand-50/30 via-cream-50/20 to-white">
            {/* Quick Suggestion Pills */}
            <div className="space-y-1.5 pb-2 border-b border-brand-100/60">
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-700 block">
                Quick Prompts
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    onClick={() => handleSendMessage(sug)}
                    className="text-[11px] bg-white text-gray-700 hover:text-brand-600 hover:bg-brand-50 px-2.5 py-1 rounded-full border border-brand-200 shadow-2xs font-medium transition-all text-left flex items-center gap-1"
                  >
                    <span>{sug}</span>
                    <ChevronRight className="w-3 h-3 text-brand-400" />
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === "customer" ? "items-end" : "items-start"
                }`}
              >
                {/* Bubble */}
                <div
                  className={`max-w-[85%] rounded-3xl p-3.5 text-xs sm:text-sm leading-relaxed shadow-soft ${
                    msg.role === "customer"
                      ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-br-xs"
                      : "bg-white text-gray-800 border border-brand-100/80 rounded-bl-xs"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Styling advice note if attached */}
                  {msg.styling_advice && (
                    <div className="mt-2.5 pt-2 border-t border-brand-100/60 text-[11px] text-brand-700 font-medium flex items-start gap-1.5 bg-brand-50/50 p-2 rounded-xl">
                      <Sparkles className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                      <span>{msg.styling_advice}</span>
                    </div>
                  )}
                </div>

                {/* Suggested Product Cards directly in Chat */}
                {msg.suggested_products && msg.suggested_products.length > 0 && (
                  <div className="mt-3 w-full space-y-2.5">
                    <span className="text-[11px] font-bold text-gray-600 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-brand-500" />
                      <span>Recommended from Live Inventory:</span>
                    </span>
                    <div className="grid grid-cols-1 gap-2.5">
                      {msg.suggested_products.map((prod) => {
                        const isAdded = addedItemIds.includes(prod.id);
                        return (
                          <div
                            key={prod.id}
                            className="bg-white rounded-2xl p-2.5 border border-brand-200/80 shadow-sm flex items-center gap-3 hover:border-brand-300 transition-all"
                          >
                            <img
                              src={
                                prod.primary_image ||
                                "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=300&q=80"
                              }
                              alt={prod.name}
                              className="w-16 h-20 object-cover rounded-xl shrink-0 bg-brand-50"
                            />
                            <div className="flex-1 min-w-0">
                              <h5 className="font-serif text-xs font-bold text-gray-900 truncate">
                                {prod.name}
                              </h5>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs font-bold text-gray-900">
                                  ₹{prod.price.toLocaleString("en-IN")}
                                </span>
                                {prod.original_price > prod.price && (
                                  <span className="text-[10px] text-gray-400 line-through">
                                    ₹{prod.original_price.toLocaleString("en-IN")}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-gray-500 truncate mt-0.5">
                                {prod.available_colors.slice(0, 2).join(", ")}
                              </div>

                              {/* Buttons */}
                              <div className="flex items-center gap-1.5 mt-2">
                                <button
                                  onClick={() => handleAddProduct(prod.id)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-all ${
                                    isAdded
                                      ? "bg-emerald-600 text-white"
                                      : "bg-brand-500 hover:bg-brand-600 text-white"
                                  }`}
                                >
                                  {isAdded ? <Check className="w-3 h-3" /> : <ShoppingBag className="w-3 h-3" />}
                                  <span>{isAdded ? "Added" : "Add to Cart"}</span>
                                </button>
                                <button
                                  onClick={() => onLaunchTryOn && onLaunchTryOn(prod)}
                                  className="px-2 py-1 rounded-full text-[10px] font-medium bg-brand-50 text-brand-700 hover:bg-brand-100 flex items-center gap-1 border border-brand-200"
                                >
                                  <Wand2 className="w-3 h-3 text-brand-500" />
                                  <span>Try-On</span>
                                </button>
                                <button
                                  onClick={() => onViewProductDetails && onViewProductDetails(prod)}
                                  className="p-1 text-gray-400 hover:text-gray-600"
                                  title="View Details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {isLoading && (
              <div className="flex items-start gap-2">
                <div className="bg-white border border-brand-100 rounded-2xl px-4 py-2.5 shadow-sm flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" />
                  <div className="w-2 h-2 rounded-full bg-brand-500 animate-bounce [animation-delay:0.2s]" />
                  <div className="w-2 h-2 rounded-full bg-brand-600 animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-white border-t border-brand-100 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Ask about dresses, budgets, occasions..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="flex-1 px-4 py-2.5 text-xs sm:text-sm rounded-full bg-brand-50/50 border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-400 text-gray-800 placeholder-gray-400"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading}
                className="w-10 h-10 rounded-full bg-gradient-to-r from-brand-500 to-brand-600 text-white flex items-center justify-center hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="text-[10px] text-gray-400 text-center mt-1.5">
              Powered by ShopSense AI Agent Orchestrator & Live Database
            </div>
          </div>
        </>
      )}
    </div>
  );
};
