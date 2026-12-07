"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Send, Smile, Paperclip, Phone, Video, MoreVertical, 
  CheckCheck, Sparkles, Wand2, ShoppingCart, Loader2, 
  ArrowLeft, ChevronLeft, ChevronRight, ShieldCheck, Info,
  X, SlidersHorizontal, Check, AlertCircle, Package, CreditCard,
  Upload, RefreshCw, QrCode, Minus, Plus, Mic, Volume2, VolumeX, Square, Maximize2
} from "lucide-react";
import { fetchApi, getSessionId, handleImageError, resolveMediaUrl } from "@/lib/api";
import { formatISTTime } from "@/lib/time";
import Link from "next/link";

// Feature flag: Virtual Try-On is hidden by default (TRY_ON_ENABLED=false)
const TRY_ON_ENABLED = process.env.NEXT_PUBLIC_TRY_ON_ENABLED === "true";

export interface LightboxData {
  imageUrl: string;
  name: string;
  price?: number;
  product?: ProductCardData;
  isLoadingDetails?: boolean;
}

export interface ProductCardData {
  id: number;
  name: string;
  description?: string;
  price: number;
  original_price?: number;
  discount_percent?: number;
  primary_image?: string;
  available_sizes?: string[];
  available_colors?: string[];
  occasion?: string;
  material?: string;
  is_trending?: boolean;
  try_on_enabled?: boolean;
  garment_image?: string;
  in_stock?: boolean;
  total_available_stock?: number;
}

export interface OrderStockItem {
  size: string;
  color: string;
  sku_variant: string;
  available_stock: number;
}

export interface TryOnResultData {
  sessionId?: number;
  product: ProductCardData;
  userImageUrl: string;
  resultImageUrl?: string;
  stylingTips: string[];
}

export interface ChatOrderData {
  type: "size_buttons" | "quantity_input" | "summary" | "payment_method" | "upi_qr" | "order_status" | "tryon_upload" | "tryon_loading" | "tryon_result" | "tryon_failed";
  product?: ProductCardData;
  sizes?: OrderStockItem[];
  selectedSize?: string;
  selectedSku?: string;
  quantity?: number;
  customerName?: string;
  customerPhone?: string;
  address?: string;
  pincode?: string;
  total?: number;
  orderNumber?: string;
  orderId?: number;
  tryOnData?: TryOnResultData;
  orderStatusResult?: {
    found: boolean;
    order_number?: string;
    status?: string;
    payment_method?: string;
    total_amount?: number;
    created_at?: string;
    items?: { product_name: string; size: string; quantity: number; total_price: number }[];
    message?: string;
  };
}

export interface ChatMessageItem {
  id: string | number;
  role: "assistant" | "customer";
  content: string;
  image?: string;
  timestamp: string;
  products?: ProductCardData[];
  showActionButtons?: boolean;
  isClosestMatch?: boolean;
  isOrderUpdate?: boolean;
  orderUpdateType?: string;
  orderData?: ChatOrderData;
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

// Media URL resolver ensuring uploaded and generated assets resolve correctly
const getMediaUrl = (url?: string | null): string => {
  return resolveMediaUrl(url);
};

// Formatted Markdown Message Renderer (Bolds **text** without asterisks, preserves linebreaks)
function FormattedMessage({ text }: { text: string }) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+?\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
          return (
            <strong key={i} className="font-bold text-gray-950">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

// Dedicated Virtual Try-On Result Card with Real Load Tracking
interface TryOnResultCardProps {
  tryOnData: TryOnResultData;
  onBuy: (product: ProductCardData) => void;
  onRetry: (product: ProductCardData) => void;
  onDeletePhoto: (photoUrl?: string, sessionId?: number) => void;
}

function TryOnResultCard({ tryOnData, onBuy, onRetry, onDeletePhoto }: TryOnResultCardProps) {
  const [resultLoaded, setResultLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const hasResultUrl = Boolean(tryOnData.resultImageUrl && tryOnData.resultImageUrl.trim());

  // If result image missing or failed to load, show failure message with 'Try again' button
  // STRICT RULE: Never show customer's original photo as if it were the result!
  if (!hasResultUrl || loadFailed) {
    return (
      <div className="bg-rose-50/95 border border-rose-200 rounded-2xl p-4 text-center space-y-3 shadow-xs">
        <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-bold text-gray-900 leading-snug">
            Try-on is busy, please try again
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Our AI model was unable to fit the dress to this photograph.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRetry(tryOnData.product)}
          className="w-full py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-xs font-bold shadow-2xs active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Try again</span>
        </button>
      </div>
    );
  }

  const beforeSrc = getMediaUrl(tryOnData.userImageUrl);
  const afterSrc = getMediaUrl(tryOnData.resultImageUrl);

  return (
    <div className="space-y-3.5 bg-gradient-to-b from-purple-50/40 to-emerald-50/40 p-3.5 rounded-2xl border border-purple-200 shadow-2xs">
      {/* Before & After Dual Display */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
            Before &amp; After View:
          </span>
          {/* ONLY show badge when real result image has successfully loaded in the browser! */}
          {resultLoaded && (
            <span className="text-[10px] font-extrabold text-[#008069] bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full shadow-2xs animate-fade-in flex items-center gap-1">
              <span>✨</span>
              <span>AI TRY-ON GENERATED</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Before: Customer Photo */}
          <div className="flex flex-col items-center">
            <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden border border-gray-300 bg-gray-100 shadow-2xs">
              <img
                src={beforeSrc}
                alt="Before (Your photo)"
                className="w-full h-full object-cover object-top"
                loading="eager"
              />
              <span className="absolute bottom-1.5 left-1.5 bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                Before
              </span>
            </div>
            <span className="text-[10px] text-gray-600 mt-1 font-medium">Your Photo</span>
          </div>

          {/* After: Real Try-On Result */}
          <div className="flex flex-col items-center">
            <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden border-2 border-[#008069] bg-emerald-50 shadow-sm flex items-center justify-center">
              {!resultLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50/90 text-gray-400 gap-1 text-[10px]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#008069]" />
                  <span>Loading...</span>
                </div>
              )}
              <img
                src={afterSrc}
                alt="After (Virtual Try-On)"
                className={`w-full h-full object-cover object-top transition-opacity duration-300 ${
                  resultLoaded ? "opacity-100" : "opacity-0"
                }`}
                loading="eager"
                onLoad={() => setResultLoaded(true)}
                onError={() => {
                  console.error("Result image load error:", afterSrc);
                  setLoadFailed(true);
                }}
              />
              {resultLoaded && (
                <span className="absolute bottom-1.5 left-1.5 bg-[#008069] text-white text-[9px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
                  <span>✨</span>
                  <span>After</span>
                </span>
              )}
            </div>
            <span className="text-[10px] text-[#008069] mt-1 font-bold">Wearing Dress</span>
          </div>
        </div>
      </div>

      {/* 2 or 3 Friendly AI Style Suggestions */}
      {resultLoaded && tryOnData.stylingTips && tryOnData.stylingTips.length > 0 && (
        <div className="bg-white/95 p-3 rounded-xl border border-purple-100 space-y-2 text-left shadow-2xs animate-fade-in">
          <p className="text-[11px] font-bold text-purple-900 uppercase tracking-wider flex items-center gap-1">
            <span>💡</span>
            <span>AI Styling Suggestions:</span>
          </p>
          <ul className="space-y-1.5 text-[11.5px] text-gray-700 leading-snug">
            {tryOnData.stylingTips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-[#008069] shrink-0 font-bold">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions: 'Buy this dress' button that starts ordering flow */}
      {resultLoaded && (
        <div className="space-y-2 pt-1 animate-fade-in">
          <button
            type="button"
            onClick={() => onBuy(tryOnData.product)}
            className="w-full py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Buy this dress</span>
          </button>

          <div className="flex items-center justify-between px-1 text-[10px] text-gray-500">
            <button
              type="button"
              onClick={() => onDeletePhoto(tryOnData.userImageUrl, tryOnData.sessionId)}
              className="text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>🗑️ Delete my uploaded photo</span>
            </button>
            <span className="text-gray-400">Stored safely for 30m</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppChatPage() {
  // Format timestamps strictly in Indian Standard Time (IST, Asia/Kolkata)
  const getKolkataTime = (dateInput?: Date | string) => {
    return formatISTTime(dateInput);
  };

  // Persistent customer session ID so chat history & order updates survive page reopens
  const [sessionId, setSessionId] = useState<string>("");
  const seenServerMsgIdsRef = useRef<Set<number>>(new Set());
  const historyHydratedRef = useRef<boolean>(false);

  useEffect(() => {
    setSessionId(getSessionId());
  }, []);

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
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Voice Input State (Web Speech API)
  type VoiceLang = "en-IN" | "hi-IN" | "kn-IN";
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-IN");
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeechSupported, setIsSpeechSupported] = useState<boolean>(true);
  const recognitionRef = useRef<any>(null);

  // Voice Replies (TTS) State
  type VoiceRepliesMode = "mic" | "on" | "off";
  const [voiceRepliesMode, setVoiceRepliesMode] = useState<VoiceRepliesMode>("mic");
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isTtsSupported, setIsTtsSupported] = useState<boolean>(false);
  const lastMessageSentByVoiceRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hasSpeech = Boolean(
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      );
      setIsSpeechSupported(hasSpeech);

      // Check SpeechSynthesis support
      const hasTts = Boolean("speechSynthesis" in window);
      setIsTtsSupported(hasTts);

      if (hasTts) {
        // Preload voices
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.getVoices();
        };

        // Load saved voice replies preference
        const savedMode = localStorage.getItem("shopsense_voice_replies") as VoiceRepliesMode | null;
        if (savedMode && (savedMode === "on" || savedMode === "off" || savedMode === "mic")) {
          setVoiceRepliesMode(savedMode);
        }
      }
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (_) {}
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }
    };
  }, []);

  // Customised Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formBudget, setFormBudget] = useState<number>(2000);
  const [selectedColours, setSelectedColours] = useState<string[]>([]);
  const [formOccasion, setFormOccasion] = useState<string>("");
  const [formDressType, setFormDressType] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Order Flow State
  const [orderProduct, setOrderProduct] = useState<ProductCardData | null>(null);
  const [lastActiveProduct, setLastActiveProduct] = useState<ProductCardData | null>(null);
  const [orderStockData, setOrderStockData] = useState<OrderStockItem[]>([]);
  const [orderSize, setOrderSize] = useState<string>("");
  const [orderSku, setOrderSku] = useState<string>("");
  const [orderQuantity, setOrderQuantity] = useState<number>(1);
  const [ownerContactEmail, setOwnerContactEmail] = useState<string>("kudshiyakathooon@gmail.com");

  // Fetch store owner contact email
  useEffect(() => {
    fetchApi<{ owner_contact_email: string }>("/settings/public")
      .then((res) => {
        if (res?.owner_contact_email) {
          setOwnerContactEmail(res.owner_contact_email);
        }
      })
      .catch(() => {});
  }, []);

  // Load saved chat history on reopen and poll every 5 seconds for live order verification/rejection updates
  useEffect(() => {
    if (!sessionId) return;
    let isCancelled = false;

    const syncChatHistory = async (isInitialLoad: boolean) => {
      try {
        const res = await fetchApi<{
          session_id: string;
          messages: any[];
        }>(`/chat/history/${encodeURIComponent(sessionId)}`);
        if (isCancelled || !res || !Array.isArray(res.messages)) return;

        if (isInitialLoad && !historyHydratedRef.current) {
          historyHydratedRef.current = true;
          if (res.messages.length > 0) {
            const hydrated: ChatMessageItem[] = [];
            for (const m of res.messages) {
              const mId = Number(m.id);
              if (mId) seenServerMsgIdsRef.current.add(mId);
              hydrated.push({
                id: `srv-${m.id}`,
                role: m.role === "customer" ? "customer" : "assistant",
                content: m.content || "",
                timestamp: getKolkataTime(m.created_at),
                products:
                  Array.isArray(m.suggested_products) && m.suggested_products.length > 0
                    ? m.suggested_products
                    : undefined,
                isOrderUpdate: Boolean(m.metadata?.is_order_update),
                orderUpdateType: m.metadata?.order_update_type,
              });
            }

            setMessages((prev) => {
              const welcome = prev[0];
              const existingKeys = new Set(prev.map((p) => String(p.id)));
              const toAdd = hydrated.filter((h) => !existingKeys.has(String(h.id)));
              if (toAdd.length === 0) return prev;
              return welcome ? [welcome, ...toAdd, ...prev.slice(1)] : hydrated;
            });
          }
          return;
        }

        const newOrderUpdates: ChatMessageItem[] = [];
        for (const m of res.messages) {
          const mId = Number(m.id);
          if (!mId || seenServerMsgIdsRef.current.has(mId)) continue;
          seenServerMsgIdsRef.current.add(mId);
          if (m.metadata?.is_order_update) {
            newOrderUpdates.push({
              id: `srv-${m.id}`,
              role: "assistant",
              content: m.content || "",
              timestamp: getKolkataTime(m.created_at),
              isOrderUpdate: true,
              orderUpdateType: m.metadata?.order_update_type,
            });
          }
        }

        if (newOrderUpdates.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((p) => String(p.id)));
            const deduped = newOrderUpdates.filter((u) => !existingIds.has(String(u.id)));
            return deduped.length > 0 ? [...prev, ...deduped] : prev;
          });
        }
      } catch {
        // Ignore transient background poll errors
      }
    };

    syncChatHistory(true);
    const intervalId = setInterval(() => {
      syncChatHistory(false);
    }, 5000);

    return () => {
      isCancelled = true;
      clearInterval(intervalId);
    };
  }, [sessionId]);

  // Delivery Details Popup Modal State
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [custName, setCustName] = useState<string>("");
  const [custPhone, setCustPhone] = useState<string>("");
  const [custAddress, setCustAddress] = useState<string>("");
  const [custPincode, setCustPincode] = useState<string>("");
  const [detailsError, setDetailsError] = useState<string | null>(null);

  // Placed Order Tracking
  const [placedOrderId, setPlacedOrderId] = useState<number | null>(null);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string>("");
  const [placedOrderTotal, setPlacedOrderTotal] = useState<number>(0);
  const [isPlacingOrder, setIsPlacingOrder] = useState<boolean>(false);
  const [isUploadingScreenshot, setIsUploadingScreenshot] = useState<boolean>(false);
  const [statusPhoneInput, setStatusPhoneInput] = useState<string>("");
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);

  // Virtual Try-On State
  const [activeTryOnProduct, setActiveTryOnProduct] = useState<ProductCardData | null>(null);
  const [isGeneratingTryOn, setIsGeneratingTryOn] = useState<boolean>(false);
  const [uploadedCustomerPhotoUrl, setUploadedCustomerPhotoUrl] = useState<string | null>(null);

  // Full-screen Dress Photo Lightbox State
  const [activeLightbox, setActiveLightbox] = useState<LightboxData | null>(null);

  const sortApparelSizes = (sizes?: string[]): string[] => {
    if (!sizes || sizes.length === 0) return [];
    const order: Record<string, number> = {
      XXS: 0, XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6, "2XL": 6, "3XL": 7,
    };
    return [...sizes]
      .map((s) => s.trim())
      .filter(Boolean)
      .sort((a, b) => {
        const oa = order[a.toUpperCase()] ?? 99;
        const ob = order[b.toUpperCase()] ?? 99;
        return oa !== ob ? oa - ob : a.localeCompare(b);
      });
  };

  const openProductLightbox = async (prod: ProductCardData) => {
    setActiveLightbox({
      imageUrl: getMediaUrl(prod.primary_image),
      name: prod.name,
      price: prod.price,
      product: prod,
      isLoadingDetails: Boolean(prod.id),
    });

    if (!prod.id) return;
    try {
      const freshProd = await fetchApi<ProductCardData>(`/products/${prod.id}`);
      setActiveLightbox((prev) => {
        if (!prev || prev.product?.id !== prod.id) return prev;
        return {
          ...prev,
          imageUrl: freshProd.primary_image ? getMediaUrl(freshProd.primary_image) : prev.imageUrl,
          name: freshProd.name || prev.name,
          price: freshProd.price ?? prev.price,
          product: { ...prev.product, ...freshProd },
          isLoadingDetails: false,
        };
      });
    } catch {
      setActiveLightbox((prev) =>
        prev && prev.product?.id === prod.id ? { ...prev, isLoadingDetails: false } : prev
      );
    }
  };

  // Close full-screen lightbox on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveLightbox(null);
      }
    };
    if (activeLightbox) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeLightbox]);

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

  // ==================== VIRTUAL TRY-ON FLOW HANDLERS ====================

  const handleStartVirtualTryOn = (prod: ProductCardData) => {
    if (!TRY_ON_ENABLED) return;
    setActiveTryOnProduct(prod);
    const currentTime = getKolkataTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `cust-tryon-req-${Date.now()}`,
        role: "customer",
        content: `I'd like to try on "${prod.name}" ✨`,
        timestamp: currentTime,
      },
      {
        id: `asst-tryon-prompt-${Date.now()}`,
        role: "assistant",
        content: `Upload a clear photo of yourself to see how **${prod.name}** looks on you! 📸\n\n*Your photo is processed privately and deleted after your session.*`,
        timestamp: currentTime,
        orderData: {
          type: "tryon_upload",
          product: prod,
        },
      },
    ]);
  };

  const handleUploadTryOnPhoto = async (file: File, prod: ProductCardData) => {
    if (!file) return;
    setIsGeneratingTryOn(true);
    const currentTime = getKolkataTime();

    // 1. Add customer upload bubble & assistant loading message
    setMessages((prev) => [
      ...prev,
      {
        id: `cust-photo-${Date.now()}`,
        role: "customer",
        content: "📸 [Uploaded photo for virtual try-on]",
        timestamp: currentTime,
      },
      {
        id: `asst-tryon-loading-${Date.now()}`,
        role: "assistant",
        content: `Fitting **${prod.name}** onto your silhouette... ⏳\nThis usually takes 20–35 seconds using our free AI fashion model.`,
        timestamp: currentTime,
        orderData: {
          type: "tryon_loading",
          product: prod,
        },
      },
    ]);

    try {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("product_id", prod.id.toString());
      formData.append("consent_given", "true");

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api-proxy";

      // 90-second timeout with retry support (allowing up to 200s total)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 200000);

      const res = await fetch(`${API_BASE}/try-on`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error("Try-on request failed");
      }

      const data = await res.json();

      // If service is busy or took > 90s or failed to generate:
      // STRICT REQUIREMENT: Never show uploaded photo as if it were the result! Show 'Try-on is busy, please try again' with a 'Try again' button
      if (data.status === "busy" || !data.result_image_url) {
        if (data.user_image_url) {
          fetch(`${API_BASE}/try-on/cleanup-photo`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ photo_url: data.user_image_url }),
          }).catch(() => {});
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `asst-tryon-busy-${Date.now()}`,
            role: "assistant",
            content: "Try-on is busy, please try again",
            timestamp: getKolkataTime(),
            orderData: {
              type: "tryon_failed",
              product: prod,
            },
            showActionButtons: true,
          },
        ]);
        return;
      }

      // Success: Save user image for session deletion & display Before & After view
      setUploadedCustomerPhotoUrl(data.user_image_url);

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-tryon-res-${Date.now()}`,
          role: "assistant",
          content: `Here is your virtual try-on result with **${prod.name}**! ✨`,
          timestamp: getKolkataTime(),
          orderData: {
            type: "tryon_result",
            product: prod,
            tryOnData: {
              sessionId: data.session_id,
              product: prod,
              userImageUrl: data.user_image_url,
              resultImageUrl: data.result_image_url,
              stylingTips: data.styling_tips || [],
            },
          },
        },
      ]);
    } catch (err: any) {
      console.error("Virtual Try-On error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-tryon-err-${Date.now()}`,
          role: "assistant",
          content: "Try-on is busy, please try again",
          timestamp: getKolkataTime(),
          orderData: {
            type: "tryon_failed",
            product: prod,
          },
          showActionButtons: true,
        },
      ]);
    } finally {
      setIsGeneratingTryOn(false);
    }
  };

  const handleDeleteUploadedPhoto = async (photoUrl?: string, sessionId?: number) => {
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api-proxy";
      await fetch(`${API_BASE}/try-on/cleanup-photo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo_url: photoUrl, session_id: sessionId }),
      });
      setUploadedCustomerPhotoUrl(null);
      showToast("Uploaded photo permanently deleted ✅");
    } catch (e) {
      console.error("Cleanup error:", e);
    }
  };

  // ==================== ORDER FLOW HANDLERS ====================

  const handleBuyClick = async (prod: ProductCardData) => {
    try {
      setIsTyping(true);
      const stockRes = await fetchApi<{
        product_id: number;
        product_name: string;
        price: number;
        primary_image: string | null;
        sizes_in_stock: OrderStockItem[];
      }>(`/orders/stock/${prod.id}`);

      if (!stockRes.sizes_in_stock || stockRes.sizes_in_stock.length === 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: `asst-oos-${Date.now()}`,
            role: "assistant",
            content: `Sorry, **${prod.name}** is currently out of stock in all sizes. Please contact the owner at ${ownerContactEmail}.`,
            timestamp: getKolkataTime(),
            showActionButtons: true,
          },
        ]);
        return;
      }

      setOrderProduct(prod);
      setOrderStockData(stockRes.sizes_in_stock);

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-buy-${Date.now()}`,
          role: "assistant",
          content: `Great choice! 🛍️ **${prod.name}** (₹${prod.price.toLocaleString("en-IN")}).\nPlease select your size:`,
          timestamp: getKolkataTime(),
          orderData: {
            type: "size_buttons",
            product: prod,
            sizes: stockRes.sizes_in_stock,
          },
        },
      ]);
    } catch (err) {
      console.error("Stock check failed:", err);
      showToast("Unable to check product stock. Please try again.");
    } finally {
      setIsTyping(false);
    }
  };

  const handleSelectSize = (item: OrderStockItem) => {
    if (!orderProduct) return;
    setOrderSize(item.size);
    setOrderSku(item.sku_variant);
    setOrderQuantity(1);

    const currentTime = getKolkataTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `cust-size-${Date.now()}`,
        role: "customer",
        content: `Size: ${item.size}`,
        timestamp: currentTime,
      },
      {
        id: `asst-qty-${Date.now()}`,
        role: "assistant",
        content: `Size **${item.size}** selected! (${item.available_stock} in stock)\nHow many would you like to order?`,
        timestamp: currentTime,
        orderData: {
          type: "quantity_input",
          product: orderProduct,
          selectedSize: item.size,
          selectedSku: item.sku_variant,
          quantity: 1,
        },
      },
    ]);
  };

  const handleConfirmQuantity = (qty: number) => {
    if (!orderProduct) return;
    setOrderQuantity(qty);
    const currentTime = getKolkataTime();

    setMessages((prev) => [
      ...prev,
      {
        id: `cust-qty-${Date.now()}`,
        role: "customer",
        content: `Quantity: ${qty}`,
        timestamp: currentTime,
      },
      {
        id: `asst-addr-${Date.now()}`,
        role: "assistant",
        content: `Please enter your delivery details (name, phone, address, pincode) in the form to proceed with your order 📦`,
        timestamp: currentTime,
      },
    ]);

    setDetailsError(null);
    setIsDetailsModalOpen(true);
  };

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) {
      setDetailsError("Please enter your full name.");
      return;
    }
    const cleanPhone = custPhone.trim().replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setDetailsError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!custAddress.trim()) {
      setDetailsError("Please enter your full delivery address.");
      return;
    }
    const cleanPincode = custPincode.trim().replace(/\D/g, "");
    if (cleanPincode.length !== 6) {
      setDetailsError("Please enter a valid 6-digit pincode.");
      return;
    }

    setDetailsError(null);
    setIsDetailsModalOpen(false);

    const total = (orderProduct?.price || 0) * orderQuantity;
    setPlacedOrderTotal(total);
    const currentTime = getKolkataTime();

    setMessages((prev) => [
      ...prev,
      {
        id: `cust-addr-${Date.now()}`,
        role: "customer",
        content: `Delivery Address:\n${custName}, ${cleanPhone}\n${custAddress} - ${cleanPincode}`,
        timestamp: currentTime,
      },
      {
        id: `asst-sum-${Date.now()}`,
        role: "assistant",
        content: `Here is your order summary. Please review and confirm:`,
        timestamp: currentTime,
        orderData: {
          type: "summary",
          product: orderProduct!,
          selectedSize: orderSize,
          selectedSku: orderSku,
          quantity: orderQuantity,
          customerName: custName,
          customerPhone: cleanPhone,
          address: custAddress,
          pincode: cleanPincode,
          total: total,
        },
      },
    ]);
  };

  const handleConfirmOrder = () => {
    const currentTime = getKolkataTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `cust-conf-${Date.now()}`,
        role: "customer",
        content: "Confirm order ✅",
        timestamp: currentTime,
      },
      {
        id: `asst-pay-${Date.now()}`,
        role: "assistant",
        content: `How would you like to pay? Please select your payment method:`,
        timestamp: currentTime,
        orderData: {
          type: "payment_method",
          total: placedOrderTotal,
        },
      },
    ]);
  };

  const handleSelectPaymentMethod = async (method: "cod" | "upi") => {
    if (!orderProduct) return;
    setIsPlacingOrder(true);
    const currentTime = getKolkataTime();

    try {
      const cleanPhone = custPhone.trim().replace(/\D/g, "");
      const cleanPincode = custPincode.trim().replace(/\D/g, "");

      const res = await fetchApi<{
        success: boolean;
        order_number: string;
        order_id: number;
        status: string;
        total_amount: number;
        payment_method: string;
        message: string;
      }>("/orders/place", {
        method: "POST",
        body: JSON.stringify({
          product_id: orderProduct.id,
          variant_sku: orderSku,
          quantity: orderQuantity,
          customer_name: custName,
          customer_phone: cleanPhone,
          address: custAddress,
          pincode: cleanPincode,
          payment_method: method,
          session_id: sessionId,
        }),
      });

      setPlacedOrderNumber(res.order_number);
      setPlacedOrderId(res.order_id);

      if (method === "cod") {
        setMessages((prev) => [
          ...prev,
          {
            id: `cust-cod-${Date.now()}`,
            role: "customer",
            content: "Cash on Delivery 📦",
            timestamp: currentTime,
          },
          {
            id: `asst-cod-done-${Date.now()}`,
            role: "assistant",
            content: `Order placed successfully! 🎉 It will reach you within a few days.\n\nYour order number is **${res.order_number}**.\nAmount to pay on delivery: ₹${res.total_amount.toLocaleString("en-IN")}.`,
            timestamp: currentTime,
            showActionButtons: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `cust-upi-${Date.now()}`,
            role: "customer",
            content: "Pay by UPI QR 📱",
            timestamp: currentTime,
          },
          {
            id: `asst-upi-prompt-${Date.now()}`,
            role: "assistant",
            content: `Please scan the QR code to pay **₹${res.total_amount.toLocaleString("en-IN")}**.\nOrder: **${res.order_number}**\n\nAfter paying, please upload your payment screenshot below so we can verify your order:`,
            timestamp: currentTime,
            orderData: {
              type: "upi_qr",
              total: res.total_amount,
              orderId: res.order_id,
              orderNumber: res.order_number,
            },
          },
        ]);
      }
    } catch (err: any) {
      console.error("Order placement error:", err);
      showToast(err?.message || "Failed to place order. Please try again.");
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleUploadScreenshot = async (file: File, orderId: number) => {
    setIsUploadingScreenshot(true);
    const currentTime = getKolkataTime();

    try {
      const formData = new FormData();
      formData.append("file", file);

      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api-proxy";
      const res = await fetch(`${API_BASE}/orders/upload-payment/${orderId}`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.detail || "Upload failed");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `cust-ss-${Date.now()}`,
          role: "customer",
          content: "📸 [Payment screenshot uploaded]",
          timestamp: currentTime,
        },
        {
          id: `asst-ss-done-${Date.now()}`,
          role: "assistant",
          content: `Thank you! Your payment screenshot is sent for verification ✅\n\nOur team will verify the payment and dispatch your order.\nOrder Number: **${placedOrderNumber}**.`,
          timestamp: currentTime,
          showActionButtons: true,
        },
      ]);
    } catch (err: any) {
      console.error("Screenshot upload error:", err);
      showToast(err?.message || "Failed to upload payment screenshot. Please try again.");
    } finally {
      setIsUploadingScreenshot(false);
    }
  };

  const handlePromptOrderStatus = () => {
    const currentTime = getKolkataTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `cust-status-req-${Date.now()}`,
        role: "customer",
        content: "📦 Check my order",
        timestamp: currentTime,
      },
      {
        id: `asst-status-prompt-${Date.now()}`,
        role: "assistant",
        content: "Please enter your 10-digit phone number to check your latest order status:",
        timestamp: currentTime,
        orderData: {
          type: "order_status",
        },
      },
    ]);
  };

  const handleCheckOrderStatus = async (phone: string) => {
    const cleanPhone = phone.trim().replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      showToast("Please enter a valid 10-digit phone number");
      return;
    }

    setIsCheckingStatus(true);
    const currentTime = getKolkataTime();

    try {
      const res = await fetchApi<{
        found: boolean;
        order_number?: string;
        status?: string;
        payment_method?: string;
        total_amount?: number;
        created_at?: string;
        items?: { product_name: string; size: string; quantity: number; total_price: number }[];
        message?: string;
      }>(`/orders/status/phone/${cleanPhone}`);

      if (res.found && res.order_number) {
        const itemLines = (res.items || [])
          .map((it) => `• ${it.product_name} (Size: ${it.size}) × ${it.quantity} - ₹${it.total_price.toLocaleString("en-IN")}`)
          .join("\n");

        setMessages((prev) => [
          ...prev,
          {
            id: `cust-phone-${Date.now()}`,
            role: "customer",
            content: `Phone: ${cleanPhone}`,
            timestamp: currentTime,
          },
          {
            id: `asst-status-found-${Date.now()}`,
            role: "assistant",
            content: `📦 **Latest Order Status**\n\n• Order Number: **${res.order_number}**\n• Status: **${res.status}**\n• Payment: **${(res.payment_method || "COD").toUpperCase()}**\n• Total: **₹${res.total_amount?.toLocaleString("en-IN")}**\n\n**Items:**\n${itemLines || "1 item"}`,
            timestamp: currentTime,
            showActionButtons: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `cust-phone-${Date.now()}`,
            role: "customer",
            content: `Phone: ${cleanPhone}`,
            timestamp: currentTime,
          },
          {
            id: `asst-status-notfound-${Date.now()}`,
            role: "assistant",
            content: `No order found for phone number **${cleanPhone}**.\n\nPlease check the number, or contact the owner at ${ownerContactEmail} for assistance.`,
            timestamp: currentTime,
            showActionButtons: true,
          },
        ]);
      }
    } catch (err) {
      console.error("Status lookup failed:", err);
      showToast("Failed to lookup order status. Please try again.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  // ==================== TEXT-TO-SPEECH (SPEECHSYNTHESIS) HELPERS ====================

  // Clean reply text to speak only the conversational sentence(s), avoiding product tables, asterisks, URLs, buttons
  const cleanTextForSpeech = (rawText: string): string => {
    if (!rawText) return "";
    let clean = rawText
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/https?:\/\/\S+/g, "");

    const lines = clean.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const conversationalLines = lines.filter(
      (l) => !l.startsWith("💡") && !l.toLowerCase().startsWith("note:") && !l.startsWith("📍")
    );
    const mainText = conversationalLines.join(" ");

    // Remove emojis
    clean = mainText.replace(/[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u2600-\u27BF]/g, "");

    // Natural rupee speech
    clean = clean.replace(/₹\s*(\d+(?:,\d+)*(?:\.\d+)?)/g, "$1 rupees");

    // Extract first 1 or 2 sentences max
    const sentenceMatches = clean.match(/[^.!?]+[.!?]+/g);
    if (sentenceMatches && sentenceMatches.length > 0) {
      clean = sentenceMatches.slice(0, 2).join(" ").trim();
    } else {
      clean = clean.slice(0, 160).trim();
    }
    return clean;
  };

  // Pick voice language from reply text or user mic selection
  const detectReplyLanguage = (text: string, currentMicLang: string): "en-IN" | "hi-IN" | "kn-IN" => {
    if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
    if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
    if (currentMicLang === "hi-IN") return "hi-IN";
    if (currentMicLang === "kn-IN") return "kn-IN";
    return "en-IN";
  };

  // Find installed SpeechSynthesis voice matching requested language
  const getVoiceForLanguage = (lang: "en-IN" | "hi-IN" | "kn-IN"): SpeechSynthesisVoice | null => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    const targetPrefix = lang.split("-")[0].toLowerCase();
    const targetExact = lang.toLowerCase().replace("_", "-");

    // 1. Try exact match (e.g. "en-in", "hi-in", "kn-in")
    let match = voices.find((v) => v.lang.toLowerCase().replace("_", "-") === targetExact);
    if (match) return match;

    // 2. Try prefix match (e.g. "en", "hi", "kn")
    match = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (match) return match;

    // 3. Fallback for English: any English voice
    if (targetPrefix === "en") {
      match = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
      if (match) return match;
    }

    return null;
  };

  // Stop any active speech
  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    setIsSpeaking(false);
  };

  // Speak assistant reply aloud
  const speakAssistantReply = (fullReplyText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (voiceRepliesMode === "off") return;

    const textToSpeak = cleanTextForSpeech(fullReplyText);
    if (!textToSpeak) return;

    try {
      window.speechSynthesis.cancel();

      const langCode = detectReplyLanguage(fullReplyText, voiceLang);
      const voice = getVoiceForLanguage(langCode);

      // If no voice available for this language on device, fail silently without scary errors
      if (!voice && langCode !== "en-IN") {
        console.info(`No installed TTS voice found for ${langCode} on this device.`);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = langCode;
      if (voice) {
        utterance.voice = voice;
      }
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setIsSpeaking(true);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
      };
      utterance.onerror = (e) => {
        console.warn("Speech synthesis error:", e);
        setIsSpeaking(false);
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn("Speech synthesis execution error:", err);
      setIsSpeaking(false);
    }
  };

  // Toggle Voice Replies speaker mode: "mic" (default) -> "on" -> "off" -> "mic"
  const toggleVoiceReplies = () => {
    const nextMode: VoiceRepliesMode =
      voiceRepliesMode === "mic" ? "on" : voiceRepliesMode === "on" ? "off" : "mic";
    setVoiceRepliesMode(nextMode);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("shopsense_voice_replies", nextMode);
      } catch (_) {}
    }
    if (nextMode === "off") {
      stopSpeaking();
      showToast("Voice replies turned off");
    } else if (nextMode === "on") {
      showToast("Voice replies on for all messages");
    } else {
      showToast("Voice replies on for mic input");
    }
  };

  // Standard chat message sender
  const handleSendMessage = async (textToSend?: string, isFromVoice: boolean = false) => {
    stopSpeaking();
    lastMessageSentByVoiceRef.current = isFromVoice;
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    // Check if user tapped 'Customised for me'
    if (text === "✨ Customised for me") {
      handleOpenCustomiseForm();
      return;
    }

    // Check if user tapped 'Check my order' or asked for order status
    if (
      text === "📦 Check my order" ||
      text.toLowerCase().includes("order status") ||
      text.toLowerCase().includes("check my order")
    ) {
      handlePromptOrderStatus();
      if (!textToSend) setInputText("");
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
        metadata?: {
          trigger_order?: boolean;
          product_ids?: number[];
          path?: string;
        };
      }>("/chat/message", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          session_id: sessionId,
        }),
      });

      const assistantMsgId = `asst-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      let fullContent = (response.content || "Here are matching outfits curated for you ✨")
        .replace(/\badd\s+to\s+bag\b/gi, "order");
      if (response.styling_advice) {
        fullContent += `\n\n💡 ${response.styling_advice}`;
      }

      // Track active product for conversational context
      if (response.suggested_products && response.suggested_products.length > 0) {
        setLastActiveProduct(response.suggested_products[0]);
      }

      // Check for Order / Buy Intent to start in-chat ordering flow
      const isOrderIntent = Boolean(
        response.metadata?.trigger_order ||
        /\b(buy|order|purchase|kharid|booking)\b/i.test(text)
      );

      const targetProd = (response.suggested_products && response.suggested_products.length > 0)
        ? response.suggested_products[0]
        : (orderProduct || lastActiveProduct);

      if (isOrderIntent && targetProd) {
        try {
          const stockRes = await fetchApi<{
            product_id: number;
            product_name: string;
            price: number;
            primary_image: string | null;
            sizes_in_stock: OrderStockItem[];
          }>(`/orders/stock/${targetProd.id}`);

          if (!stockRes.sizes_in_stock || stockRes.sizes_in_stock.length === 0) {
            setMessages((prev) => [
              ...prev,
              {
                id: assistantMsgId,
                role: "assistant",
                content: `Sorry, **${targetProd.name}** is currently out of stock in all sizes. Please contact the owner at ${ownerContactEmail}.`,
                timestamp: getKolkataTime(response.created_at),
                products: [targetProd],
                showActionButtons: false,
              }
            ]);
            return;
          }

          setOrderProduct(targetProd);
          setOrderStockData(stockRes.sizes_in_stock);

          let replyPrompt = fullContent;
          if (!replyPrompt.toLowerCase().includes("select your size") && !replyPrompt.toLowerCase().includes("select size")) {
            replyPrompt += `\n\nGreat choice! 🛍️ Please select your size below to begin your order:`;
          }

          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: "assistant",
              content: replyPrompt,
              timestamp: getKolkataTime(response.created_at),
              products: [targetProd],
              orderData: {
                type: "size_buttons",
                product: targetProd,
                sizes: stockRes.sizes_in_stock,
              },
            }
          ]);

          // Voice reply: speak assistant's text aloud if speaker enabled or sent via mic
          const shouldSpeakOrder =
            voiceRepliesMode === "on" ||
            (voiceRepliesMode === "mic" && lastMessageSentByVoiceRef.current);
          if (shouldSpeakOrder) {
            speakAssistantReply(replyPrompt);
          }
          return;
        } catch (stockErr) {
          console.error("Order flow stock check failed:", stockErr);
        }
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

      // Voice reply: speak assistant's text aloud if speaker enabled or sent via mic
      const shouldSpeak =
        voiceRepliesMode === "on" ||
        (voiceRepliesMode === "mic" && lastMessageSentByVoiceRef.current);
      if (shouldSpeak) {
        speakAssistantReply(fullContent);
      }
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

  // Web Speech API Voice Input Handler (SpeechRecognition / webkitSpeechRecognition)
  const handleToggleVoiceInput = () => {
    // 1. Immediately stop any active speech reply so mic doesn't capture assistant's voice
    stopSpeaking();

    // If currently listening, stop immediately
    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.warn("Speech stop warning:", e);
        }
      }
      setIsListening(false);
      return;
    }

    if (typeof window === "undefined") return;

    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      showToast("Voice input works in Chrome.");
      return;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.lang = voiceLang; // "en-IN", "hi-IN", or "kn-IN"
      recognition.continuous = false; // Auto-stop when speaker stops speaking
      recognition.interimResults = true; // Updates text in real time as spoken
      recognition.maxAlternatives = 1;

      let accumulatedText = "";
      let hasSent = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let interim = "";
        let final = "";
        for (let i = 0; i < event.results.length; ++i) {
          const transcript = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            final += (final ? " " : "") + transcript;
          } else {
            interim += transcript;
          }
        }
        const current = (final || interim).trim();
        if (current) {
          accumulatedText = final.trim() || current;
          setInputText(current);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "not-allowed" || event.error === "permission-denied") {
          showToast("Microphone access was denied. Please allow microphone permission in your browser.");
        } else if (event.error === "no-speech") {
          // Silent timeout when nothing heard
        } else if (event.error !== "aborted") {
          showToast("Voice input notice: " + (event.error || "Please try again."));
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (hasSent) return;

        const textToSend = accumulatedText.trim() || inputRef.current?.value?.trim() || "";
        if (textToSend) {
          hasSent = true;
          setInputText(textToSend);
          handleSendMessage(textToSend, true);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error("Speech recognition start failed:", err);
      setIsListening(false);
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        showToast("Microphone access was denied. Please allow microphone permission in your browser.");
      } else {
        showToast("Voice input works in Chrome.");
      }
    }
  };

  // Resize uploaded photo using HTML5 canvas to a maximum of 800px width
  const resizeImageToMax800 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > 800) {
            height = Math.round((height * 800) / width);
            width = 800;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
  };

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isTyping) return;
    e.target.value = ""; // Reset input so same file can be selected again if needed

    const currentTime = getKolkataTime();
    setIsTyping(true);

    try {
      // 1. Resize image to maximum 800px width
      const resizedDataUrl = await resizeImageToMax800(file);

      // 2. Add customer message with thumbnail to conversation
      const customerMsgId = `cust-img-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: customerMsgId,
          role: "customer",
          content: "Uploaded a photo to search for matching dresses",
          image: resizedDataUrl,
          timestamp: currentTime,
        }
      ]);

      // 3. Send to backend image-search endpoint
      const res = await fetchApi<any>("/chat/image-search", {
        method: "POST",
        body: JSON.stringify({
          image_data: resizedDataUrl,
          session_id: sessionId,
        }),
      });

      const isClose = Boolean(
        res.content?.startsWith("This looks like our") ||
        res.content?.toLowerCase().includes("yes, we have this dress")
      );
      const suggestedProds = res.suggested_products || [];

      if (suggestedProds.length > 0) {
        setLastActiveProduct(suggestedProds[0]);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-img-${Date.now()}`,
          role: "assistant",
          content: res.content,
          products: suggestedProds,
          isClosestMatch: isClose,
          timestamp: getKolkataTime(),
        }
      ]);
    } catch (err) {
      console.error("Image search error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "I had trouble processing that photo. Please try uploading again or ask me about our dresses!",
          products: [],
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
          <div className="flex items-center gap-1.5 sm:gap-2.5 text-white">
            {/* Voice Replies Speaker Toggle Button */}
            {isTtsSupported && (
              <button
                type="button"
                onClick={toggleVoiceReplies}
                className={`px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                  voiceRepliesMode === "off"
                    ? "bg-black/25 text-white/70 hover:bg-black/35 hover:text-white"
                    : voiceRepliesMode === "on"
                    ? "bg-white text-[#008069] shadow-xs"
                    : "bg-emerald-800/70 text-emerald-100 hover:bg-emerald-800 hover:text-white border border-emerald-400/40"
                }`}
                title={
                  voiceRepliesMode === "off"
                    ? "Voice replies: Off. Tap to turn on"
                    : voiceRepliesMode === "on"
                    ? "Voice replies: On (All messages). Tap to mute"
                    : "Voice replies: Auto (On for mic only). Tap to mute"
                }
              >
                {voiceRepliesMode === "off" ? (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {voiceRepliesMode === "off"
                    ? "Voice: Off"
                    : voiceRepliesMode === "on"
                    ? "Voice: On"
                    : "Voice: Auto"}
                </span>
              </button>
            )}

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
                    : msg.isOrderUpdate
                    ? `bg-white text-[#111b21] rounded-2xl rounded-tl-xs border-l-4 ${
                        msg.orderUpdateType === "rejected" ? "border-rose-500" : "border-emerald-600"
                      }`
                    : "bg-white text-[#111b21] rounded-2xl rounded-tl-xs"
                }`}
              >
                {/* Order Update Label */}
                {msg.isOrderUpdate && (
                  <div
                    className={`mb-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      msg.orderUpdateType === "rejected"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    <Package className="w-3 h-3" />
                    <span>
                      Order Update
                      {msg.orderUpdateType === "verified"
                        ? " • Confirmed"
                        : msg.orderUpdateType === "rejected"
                        ? " • Action Needed"
                        : ""}
                    </span>
                  </div>
                )}
                {/* Image attachment if customer uploaded one */}
                {msg.image && (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="View uploaded photo in full screen"
                    onClick={() =>
                      setActiveLightbox({
                        imageUrl: msg.image!,
                        name: "Uploaded Photo",
                      })
                    }
                    className="mb-2 max-w-[240px] rounded-xl overflow-hidden border border-black/10 shadow-2xs cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    <img
                      src={msg.image}
                      alt="Uploaded photo"
                      className="w-full h-auto object-cover max-h-[220px]"
                    />
                  </div>
                )}

                {/* Message Body with Bold Text Formatting */}
                <div className="whitespace-pre-line font-sans break-words pr-2">
                  <FormattedMessage text={msg.content} />
                </div>

                {/* Initial Greeting Buttons: '🔥 Trending dresses', '✨ Customised for me', and '📦 Check my order' */}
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

                      <button
                        type="button"
                        onClick={handlePromptOrderStatus}
                        disabled={isTyping}
                        className="bg-[#fef3c7] hover:bg-[#fde68a] text-[#92400e] active:scale-95 font-bold text-xs px-3.5 py-2 rounded-full border border-amber-300 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>📦</span>
                        <span>Check my order</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ==================== ORDER FLOW INTERACTIVE BUBBLES ==================== */}
                {msg.orderData && (
                  <div className="mt-3 pt-2.5 border-t border-gray-100">
                    {/* 1. Size Selection Buttons */}
                    {msg.orderData.type === "size_buttons" && msg.orderData.sizes && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                          Select Available Size:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {msg.orderData.sizes.map((s) => (
                            <button
                              key={s.sku_variant}
                              type="button"
                              onClick={() => handleSelectSize(s)}
                              disabled={isTyping}
                              className="px-3.5 py-2 bg-emerald-50 hover:bg-[#008069] text-[#008069] hover:text-white border border-[#008069]/40 rounded-xl font-bold text-xs shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            >
                              <span>{s.size}</span>
                              <span className="text-[10px] opacity-75 font-normal">({s.available_stock} in stock)</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 2. Quantity Selection */}
                    {msg.orderData.type === "quantity_input" && (
                      <div className="space-y-3 bg-gray-50/80 p-3 rounded-xl border border-gray-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-700">Quantity:</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setOrderQuantity((q) => Math.max(1, q - 1))}
                              className="w-7 h-7 rounded-lg bg-white border border-gray-300 text-gray-700 font-bold flex items-center justify-center hover:bg-gray-100 active:scale-95 shadow-2xs cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center font-bold text-sm text-[#008069]">{orderQuantity}</span>
                            <button
                              type="button"
                              onClick={() => setOrderQuantity((q) => q + 1)}
                              className="w-7 h-7 rounded-lg bg-white border border-gray-300 text-gray-700 font-bold flex items-center justify-center hover:bg-gray-100 active:scale-95 shadow-2xs cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleConfirmQuantity(orderQuantity)}
                          className="w-full py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-xs font-bold shadow-2xs transition-all active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Proceed to Delivery Details ➔</span>
                        </button>
                      </div>
                    )}

                    {/* 3. Order Summary & Confirm Order */}
                    {msg.orderData.type === "summary" && msg.orderData.product && (
                      <div className="bg-emerald-50/50 rounded-xl border border-emerald-200 p-3 space-y-3">
                        <div className="flex gap-3">
                          <img
                            src={getMediaUrl(msg.orderData.product.primary_image)}
                            alt={msg.orderData.product.name}
                            onError={handleImageError}
                            onClick={() => openProductLightbox(msg.orderData!.product!)}
                            className="w-16 h-20 object-cover object-top rounded-lg border border-gray-200 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                            title="Click to view full screen"
                          />
                          <div className="text-xs space-y-1 flex-1">
                            <h4 className="font-bold text-gray-900 leading-tight">{msg.orderData.product.name}</h4>
                            <p className="text-gray-600">Size: <span className="font-bold text-gray-900">{msg.orderData.selectedSize}</span></p>
                            <p className="text-gray-600">Qty: <span className="font-bold text-gray-900">{msg.orderData.quantity}</span> × ₹{msg.orderData.product.price.toLocaleString("en-IN")}</p>
                            <p className="text-emerald-800 font-bold text-sm">Total: ₹{(msg.orderData.total || 0).toLocaleString("en-IN")}</p>
                          </div>
                        </div>

                        <div className="bg-white/80 p-2.5 rounded-lg border border-emerald-100 text-[11px] text-gray-700 space-y-0.5">
                          <p className="font-bold text-gray-900 flex items-center gap-1">
                            <span>📍 Delivery to:</span> {msg.orderData.customerName} ({msg.orderData.customerPhone})
                          </p>
                          <p className="text-gray-600">{msg.orderData.address} - {msg.orderData.pincode}</p>
                        </div>

                        <button
                          type="button"
                          onClick={handleConfirmOrder}
                          className="w-full py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Confirm order</span>
                        </button>
                      </div>
                    )}

                    {/* 4. Payment Method Choice: COD vs UPI */}
                    {msg.orderData.type === "payment_method" && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                          Select Payment Mode:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectPaymentMethod("cod")}
                            disabled={isPlacingOrder}
                            className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl text-left active:scale-98 transition-all flex items-center gap-2.5 cursor-pointer"
                          >
                            <Package className="w-5 h-5 text-amber-700 shrink-0" />
                            <div>
                              <p className="font-bold text-xs text-amber-900">Cash on Delivery</p>
                              <p className="text-[10px] text-amber-700">Pay cash upon delivery</p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectPaymentMethod("upi")}
                            disabled={isPlacingOrder}
                            className="p-3 bg-violet-50 hover:bg-violet-100 border border-violet-300 rounded-xl text-left active:scale-98 transition-all flex items-center gap-2.5 cursor-pointer"
                          >
                            <QrCode className="w-5 h-5 text-violet-700 shrink-0" />
                            <div>
                              <p className="font-bold text-xs text-violet-900">Pay by UPI QR</p>
                              <p className="text-[10px] text-violet-700">Scan & pay instantly</p>
                            </div>
                          </button>
                        </div>
                        {isPlacingOrder && (
                          <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#008069] font-medium">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Securing your order...</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* 5. UPI QR Code Display & Screenshot Upload */}
                    {msg.orderData.type === "upi_qr" && msg.orderData.orderId && (
                      <div className="space-y-3 bg-violet-50/70 p-3.5 rounded-xl border border-violet-200 text-center">
                        <div>
                          <p className="text-xs font-bold text-violet-950">Scan & Pay via any UPI App</p>
                          <p className="text-base font-extrabold text-violet-700 mt-0.5">
                            ₹{(msg.orderData.total || 0).toLocaleString("en-IN")}
                          </p>
                        </div>

                        <div className="flex flex-col items-center justify-center">
                          <div className="bg-white p-2 rounded-2xl border-2 border-white shadow-md inline-block">
                            <img
                              src="/upi-qr.png"
                              alt="UPI QR Code"
                              className="w-[220px] h-[220px] object-contain rounded-xl bg-white"
                            />
                          </div>
                          <p className="text-[11px] text-gray-500 mt-2 font-medium">
                            Demo QR - a real shop puts its own QR here
                          </p>
                        </div>

                        <div className="pt-1">
                          <label className="w-full py-2.5 px-3 bg-violet-700 hover:bg-violet-800 active:scale-98 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer">
                            {isUploadingScreenshot ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Uploading Screenshot...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4" />
                                <span>Upload Payment Screenshot</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={isUploadingScreenshot}
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file && msg.orderData?.orderId) {
                                  handleUploadScreenshot(file, msg.orderData.orderId);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* 6. Order Status Lookup Input */}
                    {msg.orderData.type === "order_status" && (
                      <div className="space-y-2 bg-amber-50/70 p-3 rounded-xl border border-amber-200">
                        <label className="block text-[11px] font-bold text-amber-900 uppercase tracking-wider">
                          Enter 10-digit Phone Number:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="tel"
                            maxLength={10}
                            placeholder="e.g. 9876543210"
                            value={statusPhoneInput}
                            onChange={(e) => setStatusPhoneInput(e.target.value)}
                            className="flex-1 p-2 bg-white border border-amber-300 rounded-xl text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleCheckOrderStatus(statusPhoneInput)}
                            disabled={isCheckingStatus || statusPhoneInput.length < 10}
                            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-2xs transition-all disabled:opacity-50 active:scale-95 flex items-center gap-1 cursor-pointer"
                          >
                            {isCheckingStatus ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Check"}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 7. Virtual Try-On Upload Prompt */}
                    {TRY_ON_ENABLED && msg.orderData.type === "tryon_upload" && msg.orderData.product && (
                      <div className="space-y-3 bg-purple-50/70 p-3.5 rounded-xl border border-purple-200 text-center">
                        <div className="flex items-center gap-2.5 text-left">
                          <img
                            src={getMediaUrl(msg.orderData.product.primary_image)}
                            alt={msg.orderData.product.name}
                            onError={handleImageError}
                            className="w-12 h-14 object-cover rounded-lg border border-purple-200 shrink-0"
                          />
                          <div>
                            <p className="text-xs font-bold text-gray-900 leading-tight">
                              {msg.orderData.product.name}
                            </p>
                            <p className="text-[11px] text-purple-700 font-semibold mt-0.5">
                              Ready for Virtual Fitting ✨
                            </p>
                          </div>
                        </div>

                        <div className="pt-1">
                          <label className="w-full py-2.5 px-3 bg-[#008069] hover:bg-[#00705b] active:scale-98 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer">
                            <Upload className="w-4 h-4" />
                            <span>Upload My Photo to Try On</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file && msg.orderData?.product) {
                                  handleUploadTryOnPhoto(file, msg.orderData.product);
                                }
                              }}
                            />
                          </label>
                        </div>
                        <p className="text-[10px] text-gray-500 flex items-center justify-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 inline" />
                          <span>Photo is deleted automatically after session</span>
                        </p>
                      </div>
                    )}

                    {/* 8. Virtual Try-On Loading State */}
                    {TRY_ON_ENABLED && msg.orderData.type === "tryon_loading" && msg.orderData.product && (
                      <div className="space-y-2.5 bg-gradient-to-r from-purple-50 to-emerald-50 p-3.5 rounded-xl border border-emerald-200 text-center">
                        <div className="flex justify-center items-center gap-2 text-[#008069]">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <Sparkles className="w-4 h-4 animate-pulse text-purple-600" />
                        </div>
                        <p className="text-xs font-bold text-gray-900">
                          AI Neural Model Fitting Garment...
                        </p>
                        <p className="text-[11px] text-gray-600">
                          Please wait while your try-on renders.
                        </p>
                      </div>
                    )}

                    {/* 9. Virtual Try-On Result (Before & After View + Style Tips + Buy Button) */}
                    {TRY_ON_ENABLED && msg.orderData.type === "tryon_result" && msg.orderData.tryOnData && (
                      <TryOnResultCard
                        tryOnData={msg.orderData.tryOnData}
                        onBuy={handleBuyClick}
                        onRetry={handleStartVirtualTryOn}
                        onDeletePhoto={handleDeleteUploadedPhoto}
                      />
                    )}

                    {/* 10. Virtual Try-On Failed State with Try Again button */}
                    {TRY_ON_ENABLED && msg.orderData.type === "tryon_failed" && msg.orderData.product && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.orderData?.product) {
                              handleStartVirtualTryOn(msg.orderData.product);
                            }
                          }}
                          className="w-full py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-xs font-bold shadow-2xs active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Try again</span>
                        </button>
                      </div>
                    )}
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
                        {/* Product Photo - Clickable to open full-screen lightbox */}
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`View ${prod.name} in full screen`}
                          onClick={() => openProductLightbox(prod)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openProductLightbox(prod);
                            }
                          }}
                          className="relative aspect-[3/4] bg-[#f8f9fa] overflow-hidden cursor-pointer group"
                          title="Click to view full screen"
                        >
                          <img
                            src={getMediaUrl(prod.primary_image)}
                            alt={prod.name}
                            onError={handleImageError}
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                          {/* Subtle zoom indicator on hover */}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center pointer-events-none">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 text-white px-2.5 py-1 rounded-full shadow-md backdrop-blur-xs flex items-center gap-1 text-[11px] font-medium">
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>View</span>
                            </span>
                          </div>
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

                            {/* Available Sizes & Stock */}
                            <div className="mt-1 flex items-center justify-between text-[11px]">
                              <div className="text-gray-600 font-medium">
                                <span className="text-gray-400">Sizes: </span>
                                <span className="font-semibold text-gray-800">
                                  {prod.available_sizes && prod.available_sizes.length > 0
                                    ? prod.available_sizes.join(", ")
                                    : "Standard"}
                                </span>
                              </div>
                              <div>
                                {prod.total_available_stock !== undefined && prod.total_available_stock > 3 ? (
                                  <span className="text-emerald-700 font-semibold">{prod.total_available_stock} in stock</span>
                                ) : prod.total_available_stock !== undefined && prod.total_available_stock > 0 ? (
                                  <span className="text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 text-[10px]">
                                    Only {prod.total_available_stock} left
                                  </span>
                                ) : (
                                  <span className="text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200 text-[10px]">
                                    Out of stock
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Material */}
                            {prod.material && (
                              <div className="text-[10px] text-gray-500 font-sans line-clamp-1">
                                {prod.material}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons: 'Virtual Try-On' (if enabled & photo exists) and 'Buy' */}
                          <div className="pt-1 flex flex-col gap-1.5">
                            {Boolean(TRY_ON_ENABLED && prod.try_on_enabled && prod.garment_image) && (
                              <button
                                type="button"
                                onClick={() => handleStartVirtualTryOn(prod)}
                                className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-[#008069] active:scale-98 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-200 shadow-2xs transition-all cursor-pointer"
                              >
                                <Wand2 className="w-3.5 h-3.5 stroke-[2.2]" />
                                <span>Virtual Try-On</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleBuyClick(prod)}
                              className="w-full py-2 bg-[#008069] hover:bg-[#00705b] text-white active:scale-98 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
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

        {/* ==================== VOICE SPEAKING BANNER (WITH STOP CONTROL) ==================== */}
        {isSpeaking && (
          <div className="bg-emerald-50 border-t border-emerald-200 px-4 py-2 flex items-center justify-between text-xs text-emerald-800 animate-fade-in shrink-0 select-none">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-emerald-600 animate-pulse shrink-0" />
              <span className="font-semibold">Speaking reply aloud...</span>
            </div>
            <button
              type="button"
              onClick={stopSpeaking}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-bold rounded-lg transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
              title="Stop speaking"
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        )}

        {/* ==================== VOICE LISTENING BANNER ==================== */}
        {isListening && (
          <div className="bg-rose-50 border-t border-rose-200 px-4 py-2.5 flex items-center justify-between text-xs text-rose-800 animate-fade-in shrink-0 select-none">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"></span>
              <span className="font-semibold">
                Listening ({voiceLang === "en-IN" ? "English" : voiceLang === "hi-IN" ? "Hindi" : "Kannada"})... Speak now
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              className="text-[11px] font-bold text-rose-600 hover:text-rose-800 underline cursor-pointer"
            >
              Stop
            </button>
          </div>
        )}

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
            onClick={() => imageInputRef.current?.click()}
            disabled={isTyping}
            className="text-[#54656f] hover:text-[#111b21] p-1.5 rounded-full hover:bg-gray-200/60 transition-colors cursor-pointer disabled:opacity-50"
            title="Attach photo for image search"
          >
            <Paperclip className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={isTyping}
            onChange={handleAttachPhoto}
          />

          <div className="flex-1 bg-white rounded-full flex items-center px-4 py-2 shadow-2xs border border-gray-200">
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isTyping}
              placeholder={isListening ? "Listening... Speak now" : "Ask anything about our outfits, sizes, prices..."}
              className="w-full text-xs sm:text-sm text-[#111b21] placeholder:text-gray-400 bg-transparent focus:outline-none"
            />
          </div>

          {/* Voice Language Selector */}
          <select
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value as VoiceLang)}
            disabled={isListening}
            className="text-[11px] font-semibold bg-white hover:bg-gray-100 text-[#54656f] border border-gray-300 rounded-full px-2 py-1.5 focus:outline-none cursor-pointer transition-colors shadow-2xs shrink-0"
            title="Voice input language: English (en-IN), Hindi (hi-IN), Kannada (kn-IN)"
          >
            <option value="en-IN">EN</option>
            <option value="hi-IN">HI</option>
            <option value="kn-IN">KN</option>
          </select>

          {/* Microphone Voice Button */}
          <button
            type="button"
            onClick={handleToggleVoiceInput}
            disabled={isTyping}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 transition-all relative cursor-pointer ${
              isListening
                ? "bg-rose-500 text-white animate-pulse shadow-md"
                : "text-[#54656f] hover:text-[#111b21] hover:bg-gray-200/80 active:scale-95"
            }`}
            title={
              !isSpeechSupported
                ? "Voice input works in Chrome."
                : isListening
                ? "Listening... Tap to stop"
                : `Voice input (${voiceLang === "en-IN" ? "English" : voiceLang === "hi-IN" ? "Hindi" : "Kannada"})`
            }
          >
            <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
            {isListening && (
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600"></span>
              </span>
            )}
          </button>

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

        {/* ==================== DELIVERY DETAILS POPUP MODAL ==================== */}
        {isDetailsModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
            <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[90vh] flex flex-col animate-slide-up">
              {/* Modal Header */}
              <div className="bg-[#008069] text-white p-4 flex items-center justify-between select-none">
                <div className="flex items-center gap-2">
                  <Package className="w-5 h-5 text-white" />
                  <div>
                    <h3 className="font-bold text-sm leading-tight">Delivery Details</h3>
                    <p className="text-[11px] text-emerald-100">Where should we deliver your order?</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailsModalOpen(false)}
                  className="p-1 rounded-full hover:bg-white/10 active:scale-95 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleDetailsSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs">
                {detailsError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{detailsError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Customer Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Priya Sharma"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Phone Number (10 Digits) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="e.g. 9876543210"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value.replace(/\D/g, ""))}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Full Delivery Address <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="House/Flat No., Street, Area, Landmark, City"
                    value={custAddress}
                    onChange={(e) => setCustAddress(e.target.value)}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Pincode (6 Digits) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="e.g. 560001"
                    value={custPincode}
                    onChange={(e) => setCustPincode(e.target.value.replace(/\D/g, ""))}
                    className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#008069]"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-3 bg-[#008069] hover:bg-[#00705b] active:scale-98 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>View Order Summary ➔</span>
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

        {/* ==================== FULL-SCREEN DRESS PHOTO LIGHTBOX ==================== */}
        {activeLightbox && (() => {
          const prod = activeLightbox.product;
          if (!prod) {
            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Full-screen photo view"
                onClick={() => setActiveLightbox(null)}
                className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col items-center justify-between p-3.5 sm:p-6 animate-in fade-in duration-200 cursor-pointer select-none"
              >
                {/* Top Bar with Title & Close Button */}
                <div className="w-full flex items-center justify-between z-10 max-w-5xl px-2">
                  <div className="text-left pr-4">
                    <span className="text-white/60 text-[11px] font-semibold uppercase tracking-wider block">
                      Photo Preview
                    </span>
                    <h3 className="text-white text-sm sm:text-base font-bold font-sans truncate max-w-[240px] sm:max-w-md">
                      {activeLightbox.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    aria-label="Close photo view"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLightbox(null);
                    }}
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center shadow-lg transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/50 shrink-0"
                  >
                    <X className="w-6 h-6 stroke-[2.5]" />
                  </button>
                </div>

                {/* Center Photo */}
                <div className="flex-1 flex items-center justify-center w-full max-h-[78vh] my-auto p-1">
                  <img
                    src={activeLightbox.imageUrl}
                    alt={activeLightbox.name}
                    onError={handleImageError}
                    onClick={(e) => e.stopPropagation()}
                    className="max-w-[96vw] sm:max-w-[85vw] max-h-[75vh] sm:max-h-[78vh] w-auto h-auto object-contain rounded-2xl shadow-2xl border border-white/10 cursor-default"
                  />
                </div>

                {/* Bottom Helper Tip */}
                <div className="w-full max-w-md text-center py-2 px-4 z-10">
                  <p className="text-white/70 text-[11px] mt-1.5 drop-shadow">
                    Click outside, tap ✕ or press Escape to close
                  </p>
                </div>
              </div>
            );
          }

          const colors = (prod.available_colors || []).map((c) => c.trim()).filter(Boolean);
          const sizes = sortApparelSizes(prod.available_sizes);
          const material = prod.material?.trim();
          const description = prod.description?.trim();
          const hasStockInfo =
            prod.total_available_stock !== undefined || prod.in_stock !== undefined;
          const isInStock =
            prod.total_available_stock !== undefined
              ? prod.total_available_stock > 0
              : Boolean(prod.in_stock);
          const displayPrice = prod.price ?? activeLightbox.price;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${prod.name} details`}
              onClick={() => setActiveLightbox(null)}
              className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-6 animate-in fade-in duration-200 cursor-pointer"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-4xl max-h-[92dvh] bg-[#111b21] text-white rounded-2xl border border-white/15 shadow-2xl flex flex-col overflow-hidden cursor-default"
              >
                {/* Sticky Modal Header with Close Button */}
                <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0b141a]">
                  <div className="min-w-0 pr-3">
                    <span className="text-white/60 text-[10px] font-semibold uppercase tracking-wider block">
                      Dress Details
                    </span>
                    <h3 className="text-white text-sm sm:text-base font-bold font-sans truncate">
                      {prod.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    aria-label="Close photo view"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLightbox(null);
                    }}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/50 shrink-0"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* Responsive Body: Phone = photo on top, details below (scrollable); Desktop = side-by-side */}
                <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col md:flex-row">
                  {/* Photo Column */}
                  <div className="w-full md:w-1/2 bg-black/60 flex items-center justify-center p-3 sm:p-5 shrink-0 md:h-full">
                    <img
                      src={activeLightbox.imageUrl}
                      alt={prod.name}
                      onError={handleImageError}
                      className="w-full max-h-[42dvh] md:max-h-[70dvh] object-contain rounded-xl"
                    />
                  </div>

                  {/* Details Column */}
                  <div className="w-full md:w-1/2 p-4 sm:p-6 flex flex-col justify-between gap-4 md:overflow-y-auto">
                    <div className="space-y-4">
                      {/* Dress Name, Price & Stock Status */}
                      <div>
                        <h2 className="text-lg sm:text-xl font-bold text-white font-sans leading-snug">
                          {prod.name}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-2.5">
                          {displayPrice !== undefined && (
                            <span className="text-xl sm:text-2xl font-extrabold text-emerald-400">
                              ₹{displayPrice.toLocaleString("en-IN")}
                            </span>
                          )}
                          {prod.original_price !== undefined &&
                            displayPrice !== undefined &&
                            prod.original_price > displayPrice && (
                              <span className="text-xs sm:text-sm text-white/45 line-through">
                                ₹{prod.original_price.toLocaleString("en-IN")}
                              </span>
                            )}
                          {hasStockInfo && (
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                                isInStock
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                                  : "bg-rose-500/20 text-rose-300 border-rose-400/30"
                              }`}
                            >
                              {isInStock ? "In Stock" : "Out of Stock"}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Structured Dress Attributes (only shown if present) */}
                      {(colors.length > 0 || sizes.length > 0 || material) && (
                        <div className="space-y-3 bg-white/5 rounded-xl p-3.5 border border-white/10 text-xs sm:text-sm">
                          {colors.length > 0 && (
                            <div>
                              <span className="text-white/60 text-[11px] font-semibold uppercase tracking-wider block mb-1.5">
                                Available Colours
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {colors.map((color) => (
                                  <span
                                    key={color}
                                    className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-white text-xs font-medium"
                                  >
                                    {color}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {sizes.length > 0 && (
                            <div>
                              <span className="text-white/60 text-[11px] font-semibold uppercase tracking-wider block mb-1.5">
                                Available Sizes
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {sizes.map((size) => (
                                  <span
                                    key={size}
                                    className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-white text-xs font-semibold"
                                  >
                                    {size}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {material && (
                            <div>
                              <span className="text-white/60 text-[11px] font-semibold uppercase tracking-wider block mb-0.5">
                                Fabric / Material
                              </span>
                              <p className="text-white font-medium text-xs sm:text-sm">
                                {material}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Short Description (only shown if present) */}
                      {description && (
                        <div>
                          <span className="text-white/60 text-[11px] font-semibold uppercase tracking-wider block mb-1">
                            Description
                          </span>
                          <p className="text-white/85 text-xs sm:text-sm leading-relaxed">
                            {description}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Buy Now Action & Close Helper */}
                    <div className="pt-3 border-t border-white/10 space-y-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const selected = prod;
                          setActiveLightbox(null);
                          handleBuyClick(selected);
                        }}
                        className="w-full py-3 px-4 bg-[#008069] hover:bg-[#00705b] active:scale-[0.99] text-white rounded-xl text-sm font-bold shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ShoppingCart className="w-4 h-4 stroke-[2.2]" />
                        <span>Buy Now</span>
                      </button>
                      <p className="text-white/55 text-[11px] text-center">
                        Click outside, tap ✕ or press Escape to close
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
