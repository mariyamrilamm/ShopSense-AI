"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, Send, Minus, X, RotateCcw, 
  Lightbulb, Check, ChevronRight, Wand2, ShoppingBag, Heart, MoreVertical
} from "lucide-react";
import { fetchApi, getSessionId, resolveMediaUrl, handleImageError } from "@/lib/api";
import { useCart } from "@/lib/cartContext";
import { ProductType } from "@/components/store/ProductCard";
import { ProductPhotoActions } from "@/components/store/ProductPhotoActions";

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
}

// Illustrated Stylist Avatar exactly matching the visual reference image
const StylistAvatar = () => (
  <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-[#fbdbe4] shadow-2xs bg-[#ffe4ea] flex items-center justify-center">
    <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="50" fill="#ffdbe5" />
      <path d="M22 45C22 28 34 14 50 14C66 14 78 28 78 45C78 68 76 80 74 90H26C24 80 22 68 22 45Z" fill="#4a2e2b" />
      <rect x="44" y="60" width="12" height="15" fill="#fcd7cb" rx="3" />
      <ellipse cx="50" cy="46" rx="22" ry="24" fill="#ffdfd4" />
      <circle cx="36" cy="52" r="4" fill="#ff99aa" opacity="0.6" />
      <circle cx="64" cy="52" r="4" fill="#ff99aa" opacity="0.6" />
      <path d="M34 44C36 41 40 41 42 44" stroke="#2c1a18" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M58 44C60 41 64 41 66 44" stroke="#2c1a18" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M46 54C48 57 52 57 54 54" stroke="#d6496f" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 40C30 30 40 22 50 22C60 22 70 30 74 40C72 35 68 30 60 30C52 30 52 38 48 38C44 38 42 30 36 30C30 30 27 36 26 40Z" fill="#5a3834" />
      <path d="M24 95L32 68C36 67 44 74 50 74C56 74 64 67 68 68L76 95H24Z" fill="#ffffff" />
      <path d="M18 95L28 66C32 64 42 78 44 80L38 95H18Z" fill="#e8437f" />
      <path d="M82 95L72 66C68 64 58 78 56 80L62 95H82Z" fill="#e8437f" />
      <circle cx="28" cy="48" r="2.5" fill="#e8437f" />
      <circle cx="72" cy="48" r="2.5" fill="#e8437f" />
    </svg>
  </div>
);

// 6 Exact Quick Prompts from the visual reference
const QUICK_PROMPTS = [
  "Trending dresses",
  "Customised for me",
  "Check my order"
];

// Initial demo messages matching the visual reference image exactly
const INITIAL_DEMO_MESSAGES: ChatMessage[] = [
  {
    role: "assistant",
    content: "Hi there! 👋\nI'm your personal fashion assistant.\nTell me what you're looking for,\nand I'll help you find the perfect outfit!",
  },
  {
    role: "customer",
    content: "I need a birthday dress under ₹2,000.",
  },
  {
    role: "assistant",
    content: "Absolutely! Here are some beautiful birthday dresses within your budget. ✨",
    styling_advice: "Pair it with cute heels and a small handbag for the perfect birthday look! ♡",
    suggested_products: [
      {
        id: 1,
        name: "Floral Puff Sleeve Dress",
        slug: "floral-puff-sleeve-dress",
        description: "Delicate floral print on soft chiffon with feminine puff sleeves and sweetheart neckline.",
        category_id: 1,
        category_name: "Dresses",
        price: 1599,
        original_price: 1999,
        discount_percent: 20,
        sku: "DRS-FLORAL-001",
        is_active: true,
        occasion: "Birthday",
        style_type: "Romantic",
        rating: 4.7,
        total_reviews: 1200,
        primary_image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=400&q=80",
        available_colors: ["#f7a8b8", "#fcd5ce", "#e8437f"],
        available_sizes: ["XS", "S", "M", "L"],
        in_stock: true,
        total_available_stock: 18,
        created_at: new Date().toISOString()
      },
      {
        id: 3,
        name: "Tiered Dress",
        slug: "tiered-dress",
        description: "Soft layered tiers in delicate blush pink with front button accents and flutter sleeves.",
        category_id: 1,
        category_name: "Dresses",
        price: 1499,
        original_price: 1999,
        discount_percent: 25,
        sku: "DRS-TIERED-003",
        is_active: true,
        occasion: "Birthday",
        style_type: "Chic",
        rating: 4.6,
        total_reviews: 720,
        primary_image: "https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=400&q=80",
        available_colors: ["#f7a8b8", "#e8437f", "#fff0f3"],
        available_sizes: ["S", "M", "L"],
        in_stock: true,
        total_available_stock: 22,
        created_at: new Date().toISOString()
      },
      {
        id: 4,
        name: "Square Neck Dress",
        slug: "square-neck-dress",
        description: "Flattering square neckline and smocked waist in rich baby pink pastel cotton.",
        category_id: 1,
        category_name: "Dresses",
        price: 1639,
        original_price: 1999,
        discount_percent: 18,
        sku: "DRS-SQUARE-004",
        is_active: true,
        occasion: "Birthday",
        style_type: "Modern",
        rating: 4.7,
        total_reviews: 930,
        primary_image: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=400&q=80",
        available_colors: ["#fcd5ce", "#d8b4e2", "#f7a8b8"],
        available_sizes: ["XS", "S", "M", "XL"],
        in_stock: true,
        total_available_stock: 14,
        created_at: new Date().toISOString()
      }
    ]
  }
];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  isOpen,
  onClose,
  onViewProductDetails,
  onLaunchTryOn,
}) => {
  const { addToCart, toggleWishlist, isWishlisted, totalItems, wishlistIds, setIsCartOpen, setIsWishlistOpen } = useCart();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_DEMO_MESSAGES);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;

    const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
    const plainGreeting = /^(hi|hy|hii|hiii|hey|heyy|hello|helo|hlo|hola|good morning|good evening|good afternoon|namaste|namaskara|नमस्ते|ನಮಸ್ಕಾರ)[!.?, ]*$/.test(normalized);
    const wellbeing = /^(how are you|how r u|how're you|how is life|how's life|kaise ho|hegiddira|namaskara hegiddira)[?.!, ]*$/.test(normalized);
    const thanksBye = /^(thanks|thank you|thankyou|ty|ok|okay|great|nice|bye|byy|goodbye|tata)[!.?, ]*$/.test(normalized);
    const capability = /^(who are you|what are you|what can you do|what do you do)[?.!, ]*$/.test(normalized);

    if (plainGreeting || wellbeing || thanksBye || capability) {
      const userMsg: ChatMessage = { role: "customer", content: text };
      let reply = "Hello! Welcome to ShopSense AI. How can I help you today?";
      if (wellbeing) reply = "I'm doing great, thank you! How can I help you today?";
      if (thanksBye) reply = /^\s*(bye|byy|goodbye|tata)/i.test(normalized) ? "Goodbye! Thank you for visiting ShopSense AI. 😊" : "You're welcome! Let me know if you'd like to see dresses or kurtas.";
      if (capability) reply = "I'm your ShopSense AI shop assistant. I can help you find dresses, kurtas and outfits, show your cart or wishlist, and answer shop questions.";
      setMessages((prev) => [...prev, userMsg, { role: "assistant", content: reply }]);
      if (!textToSend) setInputText("");
      return;
    }

    const cartIntent = /^(cart|cort|crt|my cart|show cart|open cart)$/i.test(normalized);
    const wishlistIntent = /^(wishlist|wish list|wihslist|wishlest|my wishlist|show wishlist|open wishlist)$/i.test(normalized);
    if (cartIntent || wishlistIntent) {
      const userMsg: ChatMessage = { role: "customer", content: text };
      setMessages((prev) => [...prev, userMsg]);
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: cartIntent
          ? (totalItems > 0 ? "Here is your saved cart:" : "Your cart is empty")
          : (wishlistIds.length > 0 ? "Here is your saved wishlist:" : "Your wishlist is empty")
      }]);
      if (!textToSend) setInputText("");
      if (cartIntent) setIsCartOpen(true);
      if (wishlistIntent) setIsWishlistOpen(true);
      return;
    }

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
        styling_advice: res.styling_advice || "Pair with cute block heels and a small handbag for a chic celebration look!",
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Let's find the ideal piece! Tell me your budget or occasion and I'll pull matching looks from our collection.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages(INITIAL_DEMO_MESSAGES);
  };

  if (!isOpen) return null;

  return (
    <aside
      className={`fixed lg:sticky top-20 right-0 z-40 lg:z-30 w-full lg:w-[410px] xl:w-[450px] h-[calc(100vh-5rem)] flex flex-col bg-white rounded-[28px] border border-[#fbdbe4] shadow-soft-lg overflow-hidden transition-all duration-300 lg:my-4 lg:mr-4 ${
        isMinimized ? "h-14 overflow-hidden" : ""
      }`}
    >
      {/* Chat Header matching reference */}
      <div className="bg-white border-b border-[#fbdbe4] px-4 py-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          {/* Sparkle icon in soft pink rounded square */}
          <div className="w-8 h-8 rounded-xl bg-[#fff0f4] text-[#e8437f] flex items-center justify-center border border-[#fcd5ce]">
            <Sparkles className="w-4 h-4 fill-[#e8437f]/20" />
          </div>
          <div>
            <h3 className="font-sans text-[15px] font-bold text-gray-900 tracking-tight leading-tight">
              ShopSense AI
            </h3>
            <p className="text-[11px] text-gray-400 font-normal">
              Your Personal Fashion Assistant
            </p>
          </div>
        </div>

        {/* Minimize & Close Buttons */}
        <div className="flex items-center gap-1.5 text-gray-400">
          <button
            onClick={handleResetChat}
            className="p-1 hover:text-gray-700 transition-colors"
            title="Reset Chat"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1 hover:text-gray-700 transition-colors"
            title="Minimize"
          >
            <Minus className="w-4 h-4 stroke-[2.2]" />
          </button>
          <div className="relative">
            <button
              onClick={() => setIsMenuOpen((open) => !open)}
              className="p-1 hover:text-gray-700 transition-colors"
              title="Cart and wishlist"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {isMenuOpen && (
              <div className="absolute right-0 top-7 z-50 w-40 bg-white border border-[#fbdbe4] rounded-xl shadow-lg p-1.5">
                <button onClick={() => { setIsCartOpen(true); setIsMenuOpen(false); }} className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-gray-700 hover:bg-[#fff0f4] rounded-lg">
                  <span className="flex items-center gap-2"><ShoppingBag className="w-4 h-4" /> Cart</span>
                  <span className="min-w-5 h-5 px-1 rounded-full bg-[#e8437f] text-white flex items-center justify-center text-[10px]">{totalItems}</span>
                </button>
                <button onClick={() => { setIsWishlistOpen(true); setIsMenuOpen(false); }} className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-gray-700 hover:bg-[#fff0f4] rounded-lg">
                  <span className="flex items-center gap-2"><Heart className="w-4 h-4" /> Wishlist</span>
                  <span className="min-w-5 h-5 px-1 rounded-full bg-[#e8437f] text-white flex items-center justify-center text-[10px]">{wishlistIds.length}</span>
                </button>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:text-gray-700 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Scrollable Chat Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#fdf5f7]/40">
            
            {/* 1. Stylist Greeting with Cute Avatar */}
            <div className="flex items-start gap-2.5">
              <StylistAvatar />

              {/* Speech Bubble */}
              <div className="bg-white rounded-[20px] rounded-tl-xs p-3.5 text-xs sm:text-[13px] text-gray-800 shadow-2xs border border-[#fbdbe4]/70 leading-relaxed max-w-[85%] whitespace-pre-line">
                {messages[0]?.content}
              </div>
            </div>

            {/* 2. Quick Suggestion Pills matching reference */}
            <div className="pl-13 pr-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {QUICK_PROMPTS.map((prompt, idx) => (
                  <button
                    key={prompt}
                    onClick={() => handleSendMessage(prompt)}
                    className="text-[11px] font-medium bg-[#fdeef2] text-[#4a152d] hover:bg-[#fadce5] hover:text-[#e8437f] px-3 py-2 rounded-2xl border border-[#fad2de] shadow-2xs transition-all text-center flex items-center justify-center gap-1"
                  >
                    {idx === 3 && <Check className="w-3 h-3 text-[#e8437f]" />}
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="text-[11px] font-semibold bg-white text-gray-800 px-3 py-2 rounded-2xl border border-[#fad2de] shadow-2xs hover:bg-[#fff0f4] flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#d6286a]" />
                  <span>Cart</span>
                  <span className="min-w-5 h-5 px-1 rounded-full bg-[#e8437f] text-white flex items-center justify-center text-[10px]">{totalItems}</span>
                </button>
                <button
                  onClick={() => setIsWishlistOpen(true)}
                  className="text-[11px] font-semibold bg-white text-gray-800 px-3 py-2 rounded-2xl border border-[#fad2de] shadow-2xs hover:bg-[#fff0f4] flex items-center justify-center gap-2"
                >
                  <Heart className="w-3.5 h-3.5 text-[#e8437f]" />
                  <span>Wishlist</span>
                  <span className="min-w-5 h-5 px-1 rounded-full bg-[#e8437f] text-white flex items-center justify-center text-[10px]">{wishlistIds.length}</span>
                </button>
              </div>
            </div>

            {/* Render Subsequent Messages */}
            {messages.slice(1).map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === "customer" ? "items-end" : "items-start"}`}
              >
                {/* Customer Message Bubble + Avatar */}
                {msg.role === "customer" ? (
                  <div className="flex items-end gap-2 max-w-[85%]">
                    <div className="bg-[#fde4eb] text-gray-900 rounded-[20px] rounded-br-xs px-4 py-2.5 text-xs sm:text-[13px] font-medium shadow-2xs">
                      {msg.content}
                    </div>
                    <img
                      src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&q=80"
                      alt="Customer"
                      className="w-7 h-7 rounded-full object-cover shrink-0 border border-brand-200"
                    />
                  </div>
                ) : (
                  /* AI Response Bubble + Sparkle */
                  <div className="space-y-3 w-full">
                    <div className="flex items-start gap-2">
                      <div className="w-5 h-5 rounded-full bg-[#fdeef2] text-[#e8437f] flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-3 h-3 fill-current" />
                      </div>
                      <div className="bg-white rounded-[20px] rounded-tl-xs p-3 text-xs sm:text-[13px] text-gray-800 shadow-2xs border border-[#fbdbe4]/70">
                        {msg.content}
                      </div>
                    </div>

                    {/* Mini Product Cards Carousel in Chat */}
                    {msg.suggested_products && msg.suggested_products.length > 0 && (
                      <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-none pl-7">
                        {msg.suggested_products.map((prod) => (
                          <div
                            key={prod.id}
                            onClick={() => onViewProductDetails && onViewProductDetails(prod)}
                            className="w-32 shrink-0 bg-white rounded-2xl border border-[#fbdbe4] p-2 shadow-2xs hover:shadow-soft transition-all cursor-pointer flex flex-col justify-between"
                          >
                            <div>
                              <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#fff0f4] mb-2">
                                <img
                                  src={resolveMediaUrl(prod.primary_image)}
                                  alt={prod.name}
                                  onError={handleImageError}
                                  className="w-full h-full object-cover"
                                />
                                {prod.is_trending && (
                                  <div className="absolute top-1 left-1 bg-[#e8437f] text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-xs">
                                    🔥
                                  </div>
                                )}
                                <ProductPhotoActions
                                  productId={prod.id}
                                  inStock={Boolean(prod.in_stock)}
                                  compact={true}
                                />
                              </div>
                              <h5 className="font-sans text-[11px] font-bold text-gray-900 line-clamp-1 leading-snug">
                                {prod.name}
                              </h5>
                              <div className="text-[12px] font-bold text-gray-900 mt-0.5">
                                ₹{prod.price.toLocaleString("en-IN")}
                              </div>

                              {/* 3 color swatches */}
                              <div className="flex items-center gap-1 mt-1">
                                <span className="w-2 h-2 rounded-full bg-[#f7a8b8] inline-block" />
                                <span className="w-2 h-2 rounded-full bg-[#fcd5ce] inline-block" />
                                <span className="w-2 h-2 rounded-full bg-[#e8437f] inline-block" />
                              </div>
                            </div>

                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onViewProductDetails && onViewProductDetails(prod);
                                }}
                                className="py-1.5 text-[9px] font-bold rounded-lg bg-[#fde4eb] text-[#d6286a] hover:bg-[#fad2de] transition-colors"
                              >
                                Details
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Styling Tip Card matching reference */}
                    {msg.styling_advice && (
                      <div className="ml-7 p-3 bg-[#fff8f0] rounded-2xl border border-[#fed7aa]/70 text-xs text-amber-900 shadow-2xs flex items-start gap-2.5">
                        <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Lightbulb className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <span className="font-bold text-amber-900 block mb-0.5">Styling Tip:</span>
                          <span className="text-[11px] text-amber-800 leading-snug">
                            {msg.styling_advice}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Quick action chips matching reference */}
            <div className="pl-7 pt-2 flex flex-wrap gap-2">
              <button
                onClick={() => handleSendMessage("Show more options")}
                className="text-[11px] px-3 py-1 rounded-full bg-white text-gray-600 hover:text-[#d6286a] hover:bg-[#fdeef2] border border-[#fbdbe4] shadow-2xs transition-colors"
              >
                Show more options
              </button>
              <button
                onClick={() => handleSendMessage("Can you suggest matching accessories?")}
                className="text-[11px] px-3 py-1 rounded-full bg-white text-gray-600 hover:text-[#d6286a] hover:bg-[#fdeef2] border border-[#fbdbe4] shadow-2xs transition-colors"
              >
                Add accessories
              </button>
              <button
                onClick={() => handleSendMessage("How can I use virtual try-on?")}
                className="text-[11px] px-3 py-1 rounded-full bg-white text-gray-600 hover:text-[#d6286a] hover:bg-[#fdeef2] border border-[#fbdbe4] shadow-2xs transition-colors"
              >
                Try virtual try-on
              </button>
            </div>

            {/* Typing Indicator */}
            {isLoading && (
              <div className="flex items-center gap-1.5 pl-7">
                <div className="bg-white border border-brand-200 rounded-full px-3 py-1.5 shadow-2xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-600 animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar matching reference */}
          <div className="p-3 bg-white border-t border-[#fbdbe4] shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="relative flex items-center"
            >
              <Sparkles className="w-4 h-4 text-[#e8437f] absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Ask me anything about fashion..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="w-full pl-9 pr-12 py-2.5 text-xs rounded-full bg-[#fdf1f4]/70 border border-[#fbdbe4] focus:outline-none focus:ring-1 focus:ring-[#e8437f] text-gray-800 placeholder-gray-400"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading}
                className="absolute right-1.5 w-8 h-8 rounded-full bg-[#e8437f] hover:bg-[#d6286a] text-white flex items-center justify-center transition-all disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 stroke-[2.2]" />
              </button>
            </form>
          </div>
        </>
      )}
    </aside>
  );
};
