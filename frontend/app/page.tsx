"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Send, Smile, Paperclip, Phone, Video, MoreVertical, 
  CheckCheck, Sparkles, Wand2, ShoppingCart, Loader2, 
  ArrowLeft, ChevronLeft, ChevronRight, ShieldCheck, Info
} from "lucide-react";
import { fetchApi, getSessionId } from "@/lib/api";
import Link from "next/link";

export interface ProductCardData {
  id: number;
  name: string;
  price: number;
  original_price?: number;
  discount_percent?: number;
  primary_image?: string;
  available_sizes?: string[];
  available_colors?: string[];
  occasion?: string;
  material?: string;
  is_trending?: boolean;
}

export interface ChatMessageItem {
  id: string | number;
  role: "assistant" | "customer";
  content: string;
  timestamp: string;
  products?: ProductCardData[];
  showActionButtons?: boolean;
}

export default function WhatsAppChatPage() {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Helper to format current time like WhatsApp (e.g. "10:42 AM")
  const formatTime = (date?: Date) => {
    const d = date || new Date();
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
  };

  // Toast trigger
  const showToast = (text: string) => {
    setToastMessage(text);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Scroll to bottom on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Initial greeting and session load
  useEffect(() => {
    const sessionId = getSessionId();

    // Check if we already have messages in state to prevent duplicate initialization
    setMessages((prev) => {
      if (prev.length > 0) return prev;

      // Welcome greeting with the 2 required buttons
      const initialGreeting: ChatMessageItem = {
        id: "msg-welcome-greeting",
        role: "assistant",
        content: "Hello! Welcome to ShopSense AI 👋✨\nI'm your personal AI fashion stylist. Tell me what you're looking for, or pick an option below to get started:",
        timestamp: formatTime(),
        showActionButtons: true,
      };

      return [initialGreeting];
    });

    // Optional: Load prior chat history for this session from database
    fetchApi<{ messages: any[] }>(`/chat/history/${sessionId}`)
      .then((history) => {
        if (history && history.messages && history.messages.length > 0) {
          const loaded: ChatMessageItem[] = history.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.created_at ? formatTime(new Date(m.created_at)) : formatTime(),
            products: m.metadata?.product_ids ? [] : undefined,
          }));

          setMessages((current) => {
            // Deduplicate by ID
            const existingIds = new Set(current.map((m) => String(m.id)));
            const newToAdd = loaded.filter((m) => !existingIds.has(String(m.id)));
            if (newToAdd.length === 0) return current;
            return [...current, ...newToAdd];
          });
        }
      })
      .catch((err) => console.log("Chat history sync notice:", err));
  }, []);

  // Send message handler
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    const sessionId = getSessionId();
    const customerMsgId = `cust-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const currentTime = formatTime();

    // 1. Add customer message (with strict deduplication check)
    const customerMsg: ChatMessageItem = {
      id: customerMsgId,
      role: "customer",
      content: text,
      timestamp: currentTime,
    };

    setMessages((prev) => {
      if (prev.some((m) => m.id === customerMsgId)) return prev;
      return [...prev, customerMsg];
    });

    if (!textToSend) setInputText("");
    setIsTyping(true);

    try {
      // 2. Query real backend AI orchestrator & product catalogue
      const response = await fetchApi<{
        role: string;
        content: string;
        suggested_products?: ProductCardData[];
        styling_advice?: string;
        created_at?: string;
      }>("/chat/message", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          session_id: sessionId,
        }),
      });

      const assistantMsgId = `asst-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      let fullContent = response.content || "Here are matching outfits curated for you ✨";
      if (response.styling_advice) {
        fullContent += `\n\n💡 ${response.styling_advice}`;
      }

      const assistantMsg: ChatMessageItem = {
        id: assistantMsgId,
        role: "assistant",
        content: fullContent,
        timestamp: formatTime(response.created_at ? new Date(response.created_at) : new Date()),
        products: response.suggested_products || [],
      };

      setMessages((prev) => {
        // Prevent duplicate assistant response
        if (prev.some((m) => m.id === assistantMsgId)) return prev;
        return [...prev, assistantMsg];
      });
    } catch (error) {
      console.error("AI chat error:", error);
      const fallbackMsg: ChatMessageItem = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: "Sorry, I had a momentary connection glitch. Please send your message again!",
        timestamp: formatTime(),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="min-h-screen bg-[#111b21] flex justify-center items-center">
      {/* Full-Screen Container (Mobile native width, responsive centered frame on wide screens) */}
      <div className="w-full max-w-2xl h-[100dvh] bg-[#efeae2] flex flex-col relative overflow-hidden shadow-2xl">
        
        {/* ==================== WHATSAPP HEADER ==================== */}
        <header className="bg-[#008069] text-white px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between shrink-0 shadow-md z-30 select-none">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Back button icon (standard WhatsApp mobile navigation) */}
            <button 
              type="button"
              onClick={() => showToast("ShopSense AI WhatsApp Store")}
              className="text-white/90 hover:text-white p-1 rounded-full active:bg-white/10"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {/* Shop Avatar */}
            <div className="relative">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-white border border-white/30 flex items-center justify-center shadow-xs">
                {/* Chic Fashion Logo Avatar */}
                <div className="w-full h-full bg-gradient-to-tr from-[#fbcfe8] to-[#f472b6] flex items-center justify-center text-[#831843] font-bold text-base">
                  👗
                </div>
              </div>
              {/* Online pulsing indicator */}
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-[#008069] rounded-full"></span>
            </div>

            {/* Shop Name & Online Status */}
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <h1 className="font-sans font-bold text-[15px] sm:text-base leading-tight tracking-wide">
                  ShopSense AI
                </h1>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded text-white font-medium">
                  Verified
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] sm:text-xs text-emerald-100 font-normal">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
                <span>online</span>
              </div>
            </div>
          </div>

          {/* Header Action Icons */}
          <div className="flex items-center gap-2 sm:gap-3 text-white">
            <button
              onClick={() => showToast("Voice calling is available via WhatsApp Business")}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              title="Call"
            >
              <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              onClick={() => showToast("Video styling consultations coming soon!")}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              title="Video"
            >
              <Video className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
                title="Options"
              >
                <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {/* WhatsApp Dropdown Menu */}
              {showMenu && (
                <div className="absolute right-0 top-10 bg-white text-gray-800 rounded-xl shadow-xl border border-gray-100 py-1.5 w-48 z-50 text-xs">
                  <Link
                    href="/admin"
                    className="px-4 py-2 hover:bg-gray-100 flex items-center gap-2 text-gray-700 font-medium"
                    onClick={() => setShowMenu(false)}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#008069]" />
                    <span>Store Admin Dashboard</span>
                  </Link>
                  <Link
                    href="/admin/chats"
                    className="px-4 py-2 hover:bg-gray-100 flex items-center gap-2 text-gray-700 font-medium"
                    onClick={() => setShowMenu(false)}
                  >
                    <Info className="w-4 h-4 text-[#008069]" />
                    <span>View Chat Transcripts</span>
                  </Link>
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      showToast("ShopSense AI: Instagram-to-WhatsApp Intelligent Shopping");
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 text-gray-700 font-medium"
                  >
                    About ShopSense
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ==================== WHATSAPP CHAT AREA ==================== */}
        <div 
          className="flex-1 overflow-y-auto px-2.5 sm:px-4 py-3 sm:py-4 space-y-3.5 scrollbar-thin select-text"
          style={{
            backgroundImage: `radial-gradient(#0000000a 1px, transparent 1px)`,
            backgroundSize: "20px 20px",
          }}
          onClick={() => setShowMenu(false)}
        >
          {/* WhatsApp Date Separator Pill */}
          <div className="flex justify-center my-1">
            <span className="bg-[#ffffffcc] text-[#54656f] text-[11px] font-semibold px-3 py-1 rounded-lg shadow-2xs uppercase tracking-wider backdrop-blur-xs">
              Today
            </span>
          </div>

          {/* WhatsApp Security Encryption Notice */}
          <div className="flex justify-center mb-2">
            <div className="bg-[#ffeecd]/90 text-[#54656f] text-[11px] px-3.5 py-1.5 rounded-lg shadow-2xs max-w-sm text-center leading-snug flex items-center gap-1.5 border border-[#fae2a5]/50">
              <span className="text-xs">🔒</span>
              <span>Messages are end-to-end encrypted. No one outside of this chat can read them.</span>
            </div>
          </div>

          {/* Render All Messages in Conversation */}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "customer" ? "items-end" : "items-start"
              }`}
            >
              {/* WhatsApp Message Bubble */}
              <div
                className={`relative max-w-[88%] sm:max-w-[80%] px-3.5 py-2.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] text-[13.5px] sm:text-[14px] leading-relaxed ${
                  msg.role === "customer"
                    ? "bg-[#d9fdd3] text-[#111b21] rounded-2xl rounded-tr-xs"
                    : "bg-white text-[#111b21] rounded-2xl rounded-tl-xs"
                }`}
              >
                {/* Message Body */}
                <div className="whitespace-pre-line font-sans break-words pr-2">
                  {msg.content}
                </div>

                {/* Initial Greeting Buttons: '🔥 Trending dresses' and '✨ Customised for me' */}
                {msg.showActionButtons && (
                  <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-col gap-2">
                    <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                      Quick Choices:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSendMessage("🔥 Trending dresses")}
                        disabled={isTyping}
                        className="bg-[#e7ffdb] hover:bg-[#d0f8be] text-[#006a54] active:scale-95 font-bold text-xs px-3.5 py-2 rounded-full border border-[#008069]/30 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>🔥</span>
                        <span>Trending dresses</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendMessage("✨ Customised for me")}
                        disabled={isTyping}
                        className="bg-[#f0f9ff] hover:bg-[#e0f2fe] text-[#0369a1] active:scale-95 font-bold text-xs px-3.5 py-2 rounded-full border border-sky-300 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>✨</span>
                        <span>Customised for me</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Timestamp & Read Receipt Checkmarks inside Bubble */}
                <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-[#667781] select-none float-right ml-2">
                  <span>{msg.timestamp}</span>
                  {msg.role === "customer" && (
                    <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb] stroke-[2.2]" />
                  )}
                </div>
              </div>

              {/* ==================== SWIPEABLE PRODUCT CARDS ==================== */}
              {msg.products && msg.products.length > 0 && (
                <div className="w-full mt-2.5 max-w-full">
                  <div className="text-[11px] font-bold text-[#54656f] uppercase tracking-wider px-1 mb-1.5 flex items-center justify-between">
                    <span>Swipe to explore {msg.products.length} outfits:</span>
                    <span className="text-[10px] text-[#008069] font-semibold">👉 Swipe</span>
                  </div>

                  {/* Horizontal Scroll Carousel */}
                  <div className="flex gap-3 overflow-x-auto pb-3 pt-1 scrollbar-none snap-x snap-mandatory px-0.5">
                    {msg.products.map((prod) => (
                      <div
                        key={prod.id}
                        className="w-[210px] sm:w-[230px] shrink-0 snap-start bg-white rounded-2xl border border-gray-200/90 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                      >
                        {/* Product Photo */}
                        <div className="relative aspect-[3/4] bg-[#f8f9fa] overflow-hidden">
                          <img
                            src={prod.primary_image || "/uploads/denim_dress.jpg"}
                            alt={prod.name}
                            className="w-full h-full object-cover object-top hover:scale-103 transition-transform duration-300"
                            loading="lazy"
                          />
                          {prod.is_trending && (
                            <span className="absolute top-2 left-2 bg-[#008069] text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1 uppercase tracking-wider">
                              <span>🔥</span>
                              <span>Trending</span>
                            </span>
                          )}
                          {prod.occasion && (
                            <span className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-2 py-0.5 rounded-full">
                              {prod.occasion}
                            </span>
                          )}
                        </div>

                        {/* Card Content */}
                        <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                          <div>
                            {/* Product Name */}
                            <h4 className="font-sans font-bold text-[13px] text-gray-900 line-clamp-1 leading-snug">
                              {prod.name}
                            </h4>

                            {/* Price */}
                            <div className="flex items-baseline gap-1.5 mt-0.5">
                              <span className="text-[15px] font-extrabold text-[#111b21]">
                                ₹{prod.price.toLocaleString("en-IN")}
                              </span>
                              {prod.original_price && prod.original_price > prod.price && (
                                <span className="text-[11px] text-gray-400 line-through">
                                  ₹{prod.original_price.toLocaleString("en-IN")}
                                </span>
                              )}
                            </div>

                            {/* Available Sizes */}
                            <div className="mt-1 text-[11px] text-gray-600 font-medium">
                              <span className="text-gray-400">Sizes: </span>
                              <span className="font-semibold text-gray-800">
                                {prod.available_sizes && prod.available_sizes.length > 0
                                  ? prod.available_sizes.join(", ")
                                  : "Standard"}
                              </span>
                            </div>

                            {/* Material */}
                            {prod.material && (
                              <div className="text-[10px] text-gray-500 font-sans line-clamp-1">
                                {prod.material}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons: 'Virtual Try-On' and 'Buy' */}
                          <div className="pt-1 flex flex-col gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                showToast(`Virtual Try-On for "${prod.name}" is coming soon! ✨`)
                              }
                              className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-[#008069] active:scale-98 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-200 shadow-2xs transition-all"
                            >
                              <Wand2 className="w-3.5 h-3.5 stroke-[2.2]" />
                              <span>Virtual Try-On</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                showToast(`Instant WhatsApp Checkout for "${prod.name}" is coming soon! 🛍️`)
                              }
                              className="w-full py-2 bg-[#008069] hover:bg-[#00705b] text-white active:scale-98 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all"
                            >
                              <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />
                              <span>Buy Now</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex items-start">
              <div className="bg-white text-gray-500 rounded-2xl rounded-tl-xs px-4 py-2.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flex items-center gap-1.5 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#008069] animate-bounce"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#008069] animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#008069] animate-bounce [animation-delay:0.4s]"></span>
                <span className="text-[11px] font-medium text-gray-500 ml-1">ShopSense is replying...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ==================== WHATSAPP BOTTOM INPUT BAR ==================== */}
        <div className="bg-[#f0f2f5] p-2 sm:p-3 border-t border-gray-200/80 flex items-center gap-1.5 sm:gap-2 shrink-0 select-none">
          {/* Emoji Button */}
          <button
            type="button"
            onClick={() => showToast("Emoji panel")}
            className="text-[#54656f] hover:text-[#111b21] p-1.5 rounded-full hover:bg-gray-200/60 transition-colors"
            title="Emoji"
          >
            <Smile className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Attachment Button */}
          <button
            type="button"
            onClick={() => showToast("Photo sharing is coming soon!")}
            className="text-[#54656f] hover:text-[#111b21] p-1.5 rounded-full hover:bg-gray-200/60 transition-colors"
            title="Attach"
          >
            <Paperclip className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Message Input Pill */}
          <div className="flex-1 bg-white rounded-full flex items-center px-4 py-2 shadow-2xs border border-gray-200">
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isTyping}
              placeholder="Ask anything about our outfits, sizes, prices..."
              className="w-full text-xs sm:text-sm text-[#111b21] placeholder:text-gray-400 bg-transparent focus:outline-none"
            />
          </div>

          {/* WhatsApp Circular Green Send Button */}
          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isTyping}
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm transition-all ${
              inputText.trim() && !isTyping
                ? "bg-[#008069] hover:bg-[#00705b] text-white active:scale-95 cursor-pointer"
                : "bg-gray-300 text-gray-500 cursor-not-allowed opacity-70"
            }`}
            title="Send"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </div>

        {/* In-App Toast Notification */}
        {toastMessage && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-[#111b21]/90 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg backdrop-blur-xs flex items-center gap-2 border border-white/10 animate-fade-in max-w-[90%] text-center">
            <span>✨</span>
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}
