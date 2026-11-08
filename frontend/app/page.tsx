"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Send, Smile, Paperclip, Phone, Video, MoreVertical, 
  CheckCheck, Sparkles, Wand2, ShoppingCart, Loader2, 
  ArrowLeft, ChevronLeft, ChevronRight, ShieldCheck, Info,
  X, SlidersHorizontal, Check, AlertCircle
} from "lucide-react";
import { fetchApi } from "@/lib/api";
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
  isClosestMatch?: boolean;
}

// Available Colour Choices for Customise Form
const COLOUR_CHOICES = [
  { name: "Champagne Ivory", hex: "#F7E7CE", border: "#E2CFB0" },
  { name: "Celestial Blue", hex: "#87CEEB", border: "#64B5D6" },
  { name: "Denim Blue", hex: "#3A608F", border: "#274770" },
  { name: "Sage Green", hex: "#9CAF88", border: "#7D8F6B" },
  { name: "Taupe Grey", hex: "#B38B6D", border: "#947055" },
  { name: "Crimson Red", hex: "#990000", border: "#7A0000" },
  { name: "Blush Pink", hex: "#FFB6C1", border: "#E89AA6" },
  { name: "Classic Black", hex: "#1F2937", border: "#111827" },
  { name: "Cream White", hex: "#FFFFF0", border: "#E5E5D8" },
];

export default function WhatsAppChatPage() {
  // Format timestamps strictly in customer's local time (Asia/Kolkata) from the same clock
  const getKolkataTime = (dateInput?: Date | string) => {
    const d = dateInput ? new Date(dateInput) : new Date();
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Fresh unique session ID on every page load (never restored from localStorage for customer)
  const [sessionId] = useState(() => "sess_" + Date.now() + "_" + Math.random().toString(36).substring(2, 9));

  // Chat messages strictly initialized with only the welcome message and two buttons
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => [
    {
      id: "msg-welcome-greeting",
      role: "assistant",
      content: "Hello! Welcome to ShopSense AI 👋✨\nI'm your personal AI fashion stylist. Tell me what you're looking for, or pick an option below to get started:",
      timestamp: getKolkataTime(),
      showActionButtons: true,
    }
  ]);

  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Customised Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formBudget, setFormBudget] = useState<number>(2000);
  const [selectedColours, setSelectedColours] = useState<string[]>([]);
  const [formOccasion, setFormOccasion] = useState<string>("");
  const [formDressType, setFormDressType] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Toast trigger
  const showToast = (text: string) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 2800);
  };

  // Scroll to bottom on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Toggle colour selection in form
  const toggleColour = (colName: string) => {
    setSelectedColours((prev) =>
      prev.includes(colName) ? prev.filter((c) => c !== colName) : [...prev, colName]
    );
  };

  // Open Customise Form
  const handleOpenCustomiseForm = () => {
    setFormError(null);
    setIsFormOpen(true);
  };

  // Submit Customise Form
  const handleSubmitCustomiseForm = async (e: React.FormEvent) => {
    e.preventDefault();

    // Field Validation: require Occasion and Type of dress
    if (!formOccasion) {
      setFormError("Please select an Occasion (e.g. Wedding, Party, Casual).");
      return;
    }
    if (!formDressType) {
      setFormError("Please select a Type of dress (e.g. Gown, Kurta, Jeans/Pant combo).");
      return;
    }
    setFormError(null);
    setIsSubmittingForm(true);

    const currentTime = getKolkataTime();
    const customerMsgId = `cust-form-${Date.now()}`;

    // Summary of form selection for the chat bubble
    const summaryParts = [
      `Occasion: ${formOccasion.charAt(0).toUpperCase() + formOccasion.slice(1)}`,
      `Type: ${formDressType.toUpperCase()}`,
      `Budget: up to ₹${formBudget.toLocaleString("en-IN")}`
    ];
    if (selectedColours.length > 0) {
      summaryParts.push(`Colours: ${selectedColours.join(", ")}`);
    }

    const customerSummary = "✨ Customised for me:\n" + summaryParts.join(" • ");

    // Append customer message
    setMessages((prev) => [
      ...prev,
      {
        id: customerMsgId,
        role: "customer",
        content: customerSummary,
        timestamp: currentTime,
      }
    ]);

    // Close the form
    setIsFormOpen(false);
    setIsTyping(true);

    try {
      // Call dedicated backend customization endpoint
      const response = await fetchApi<{
        role: string;
        content: string;
        is_closest_match: boolean;
        suggested_products: ProductCardData[];
        styling_advice?: string;
        created_at: string;
      }>("/chat/customise", {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          budget: formBudget,
          colours: selectedColours,
          occasion: formOccasion,
          dress_type: formDressType,
        }),
      });

      const assistantMsgId = `asst-form-${Date.now()}`;
      let replyContent = response.content;
      if (response.styling_advice) {
        replyContent += `\n\n💡 ${response.styling_advice}`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: "assistant",
          content: replyContent,
          timestamp: getKolkataTime(response.created_at),
          products: response.suggested_products || [],
          isClosestMatch: response.is_closest_match,
        }
      ]);
    } catch (err) {
      console.error("Customise error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sorry, I had a momentary connection glitch while tailoring your outfits. Please try again!",
          timestamp: getKolkataTime(),
        }
      ]);
    } finally {
      setIsTyping(false);
      setIsSubmittingForm(false);
    }
  };

  // Standard chat message sender
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    // Check if user tapped 'Customised for me'
    if (text === "✨ Customised for me") {
      handleOpenCustomiseForm();
      return;
    }

    const customerMsgId = `cust-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const currentTime = getKolkataTime();

    // 1. Add customer message (with strict deduplication)
    setMessages((prev) => {
      if (prev.some((m) => m.id === customerMsgId)) return prev;
      return [
        ...prev,
        {
          id: customerMsgId,
          role: "customer",
          content: text,
          timestamp: currentTime,
        }
      ];
    });

    if (!textToSend) setInputText("");
    setIsTyping(true);

    try {
      const response = await fetchApi<{
        role: string;
        content: string;
        suggested_products?: ProductCardData[];
        styling_advice?: string;
        follow_up_suggestions?: string[];
        created_at?: string;
      }>("/chat/message", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          session_id: sessionId,
        }),
      });

      const assistantMsgId = `asst-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      let fullContent = response.content || "Here are matching outfits curated for you ✨";
      if (response.styling_advice) {
        fullContent += `\n\n💡 ${response.styling_advice}`;
      }

      // Check if greeting response (show buttons)
      const isGreetingResponse = response.follow_up_suggestions?.includes("🔥 Trending dresses");

      setMessages((prev) => {
        if (prev.some((m) => m.id === assistantMsgId)) return prev;
        return [
          ...prev,
          {
            id: assistantMsgId,
            role: "assistant",
            content: fullContent,
            timestamp: getKolkataTime(response.created_at),
            products: response.suggested_products || [],
            showActionButtons: isGreetingResponse || false,
          }
        ];
      });
    } catch (error) {
      console.error("AI chat error:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Sorry, I had a momentary connection glitch. Please send your message again!",
          timestamp: getKolkataTime(),
        }
      ]);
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
                <div className="w-full h-full bg-gradient-to-tr from-[#fbcfe8] to-[#f472b6] flex items-center justify-center text-[#831843] font-bold text-base">
                  👗
                </div>
              </div>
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
              onClick={() => showToast("Voice styling assistance via WhatsApp Business")}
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
                        onClick={handleOpenCustomiseForm}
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
                    <span>
                      {msg.isClosestMatch ? "🔍 Closest matches:" : `Matching outfits (${msg.products.length}):`}
                    </span>
                    <span className="text-[10px] text-[#008069] font-semibold">👉 Swipe</span>
                  </div>

                  {/* Horizontal Scroll Carousel */}
                  <div className="flex gap-3 overflow-x-auto pb-3 pt-1 scrollbar-none snap-x snap-mandatory px-0.5">
                    {msg.products.map((prod) => (
                      <div
                        key={prod.id}
                        className={`w-[210px] sm:w-[230px] shrink-0 snap-start bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow ${
                          msg.isClosestMatch ? "border-amber-300" : "border-gray-200/90"
                        }`}
                      >
                        {/* Product Photo */}
                        <div className="relative aspect-[3/4] bg-[#f8f9fa] overflow-hidden">
                          <img
                            src={prod.primary_image || "/uploads/denim_dress.jpg"}
                            alt={prod.name}
                            className="w-full h-full object-cover object-top hover:scale-103 transition-transform duration-300"
                            loading="lazy"
                          />
                          {msg.isClosestMatch ? (
                            <span className="absolute top-2 left-2 bg-amber-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wider">
                              Closest Match
                            </span>
                          ) : prod.is_trending ? (
                            <span className="absolute top-2 left-2 bg-[#008069] text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1 uppercase tracking-wider">
                              <span>🔥</span>
                              <span>Trending</span>
                            </span>
                          ) : null}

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
                              <span>Buy</span>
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
                <span className="text-[11px] font-medium text-gray-500 ml-1">ShopSense is typing...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ==================== WHATSAPP BOTTOM INPUT BAR ==================== */}
        <div className="bg-[#f0f2f5] p-2 sm:p-3 border-t border-gray-200/80 flex items-center gap-1.5 sm:gap-2 shrink-0 select-none">
          <button
            type="button"
            onClick={() => showToast("Emoji panel")}
            className="text-[#54656f] hover:text-[#111b21] p-1.5 rounded-full hover:bg-gray-200/60 transition-colors"
            title="Emoji"
          >
            <Smile className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          <button
            type="button"
            onClick={() => showToast("Photo sharing is coming soon!")}
            className="text-[#54656f] hover:text-[#111b21] p-1.5 rounded-full hover:bg-gray-200/60 transition-colors"
            title="Attach"
          >
            <Paperclip className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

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

        {/* ==================== CUSTOMISED FOR ME SLIDE-UP MODAL FORM ==================== */}
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4">
            <div 
              className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-slide-up border border-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="bg-[#008069] text-white p-4 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-emerald-200" />
                  <h3 className="font-sans font-bold text-base">Customised for me</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="p-1 rounded-full hover:bg-white/10 text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form Body */}
              <form onSubmit={handleSubmitCustomiseForm} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
                {/* Validation Error Message */}
                {formError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* 1. Occasion Dropdown */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Occasion <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formOccasion}
                    onChange={(e) => setFormOccasion(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                    required
                  >
                    <option value="">Select occasion...</option>
                    <option value="wedding">wedding</option>
                    <option value="party">party</option>
                    <option value="casual">casual</option>
                    <option value="festival">festival</option>
                    <option value="office">office</option>
                  </select>
                </div>

                {/* 2. Type of Dress Dropdown */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Type of dress <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formDressType}
                    onChange={(e) => setFormDressType(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                    required
                  >
                    <option value="">Select type...</option>
                    <option value="gown">gown</option>
                    <option value="maxi">maxi</option>
                    <option value="kurta">kurta</option>
                    <option value="salwar">salwar</option>
                    <option value="abaya">abaya</option>
                    <option value="denim">denim</option>
                    <option value="jeans/pant combo">jeans/pant combo</option>
                  </select>
                </div>

                {/* 3. Budget (Number Input + Slider) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      Budget (₹)
                    </label>
                    <span className="font-mono font-bold text-sm text-[#008069]">
                      ₹{formBudget.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="800"
                    max="5000"
                    step="100"
                    value={formBudget}
                    onChange={(e) => setFormBudget(Number(e.target.value))}
                    className="w-full accent-[#008069] h-2 bg-gray-200 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-400 mt-1 font-mono">
                    <span>₹800</span>
                    <span>₹2,000</span>
                    <span>₹3,500</span>
                    <span>₹5,000</span>
                  </div>
                </div>

                {/* 4. Colour Buttons (Multiple Choice) */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                    Colours <span className="text-gray-400 font-normal">(Multiple Choice)</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {COLOUR_CHOICES.map((col) => {
                      const isSelected = selectedColours.includes(col.name);
                      return (
                        <button
                          key={col.name}
                          type="button"
                          onClick={() => toggleColour(col.name)}
                          className={`p-2 rounded-xl border flex items-center gap-1.5 text-left text-[11px] font-semibold transition-all ${
                            isSelected
                              ? "bg-emerald-50 border-[#008069] text-[#008069] shadow-2xs"
                              : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="truncate flex-1">{col.name}</span>
                          {isSelected && <Check className="w-3 h-3 text-[#008069] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmittingForm}
                    className="w-full py-3 bg-[#008069] hover:bg-[#00705b] active:scale-98 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSubmittingForm ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Searching Outfits...</span>
                      </>
                    ) : (
                      <>
                        <span>✨</span>
                        <span>Show my dresses</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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
