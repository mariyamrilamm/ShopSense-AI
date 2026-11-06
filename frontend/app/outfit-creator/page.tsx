"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { 
  Sparkles, ShoppingBag, Check, ArrowRight, Wand2, 
  Layers, Palette, Tag 
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useCart } from "@/lib/cartContext";

const OCCASIONS = [
  "Birthdays",
  "Weddings",
  "College",
  "Festivals",
  "Parties",
  "Casual outings",
  "Restaurant celebrations"
];

const COLORS = ["Any Palette", "Baby Pink", "Blush Pink", "Rose Gold", "Ivory", "Cream", "Rani Pink"];

export default function OutfitCreatorPage() {
  const { addToCart } = useCart();
  const [selectedOccasion, setSelectedOccasion] = useState<string>("Birthdays");
  const [selectedColor, setSelectedColor] = useState<string>("Baby Pink");
  const [budget, setBudget] = useState<number>(4000);
  const [outfit, setOutfit] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAddingAll, setIsAddingAll] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const generateOutfit = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<any>("/outfits/recommend", {
        method: "POST",
        body: JSON.stringify({
          occasion: selectedOccasion,
          budget: budget,
          preferred_color: selectedColor === "Any Palette" ? undefined : selectedColor,
        }),
      });
      setOutfit(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    generateOutfit();
  }, [selectedOccasion]);

  const handleAddAllToCart = async () => {
    if (!outfit?.items) return;
    setIsAddingAll(true);
    try {
      for (const item of outfit.items) {
        await addToCart(item.product.id, undefined, 1);
      }
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 2500);
    } finally {
      setIsAddingAll(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span>AI Fashion Stylist & Outfit Matchmaker</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900">
            AI Outfit Creator
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Select your occasion and colour preference. Our AI Agent combines matching dresses, shoes, handbags, and jewellery with a verified Match Score.
          </p>
        </div>

        {/* Controls Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-brand-100 shadow-soft mb-10 space-y-6">
          {/* Occasion Selection */}
          <div>
            <span className="text-xs font-bold text-gray-700 block mb-2.5">
              1. Select Occasion:
            </span>
            <div className="flex flex-wrap gap-2">
              {OCCASIONS.map((occ) => (
                <button
                  key={occ}
                  onClick={() => setSelectedOccasion(occ)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                    selectedOccasion === occ
                      ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md shadow-brand-200"
                      : "bg-white text-gray-700 border border-gray-200 hover:border-brand-300 hover:bg-brand-50/50"
                  }`}
                >
                  {occ}
                </button>
              ))}
            </div>
          </div>

          {/* Color & Budget Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-brand-100/60">
            <div>
              <span className="text-xs font-bold text-gray-700 block mb-2">
                2. Preferred Palette:
              </span>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((col) => (
                  <button
                    key={col}
                    onClick={() => setSelectedColor(col)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                      selectedColor === col
                        ? "bg-brand-500 text-white border-brand-500 font-semibold"
                        : "bg-white text-gray-700 border-gray-200 hover:border-brand-300"
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold text-gray-700 mb-2">
                <span>3. Outfit Budget Limit:</span>
                <span className="text-brand-600">₹{budget.toLocaleString("en-IN")}</span>
              </div>
              <input
                type="range"
                min="2000"
                max="10000"
                step="500"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full accent-brand-500 h-2 bg-gray-200 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                <span>₹2,000</span>
                <span>₹10,000</span>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={generateOutfit}
              disabled={isLoading}
              className="px-6 py-2.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-semibold hover:shadow-md transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isLoading ? "Styling Outfit..." : "Generate AI Look"}</span>
            </button>
          </div>
        </div>

        {/* Generated Outfit Output */}
        {isLoading ? (
          <div className="p-16 text-center text-sm text-gray-500 flex flex-col items-center gap-3">
            <Sparkles className="w-8 h-8 text-brand-500 animate-spin" />
            <span>Harmonizing textures, hardware, and colour palettes...</span>
          </div>
        ) : outfit ? (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-brand-100 shadow-soft-lg space-y-8">
            {/* Title & Score Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-brand-100">
              <div>
                <span className="text-xs uppercase tracking-wider font-bold text-brand-600">
                  {outfit.occasion} Look
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  {outfit.outfit_title}
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 mt-2 max-w-xl leading-relaxed">
                  {outfit.styling_explanation}
                </p>
              </div>

              {/* Match Score Display */}
              <div className="bg-gradient-to-br from-brand-500 to-brand-600 text-white p-5 rounded-3xl text-center shadow-lg shadow-brand-200 shrink-0 min-w-[200px]">
                <div className="text-[10px] uppercase font-bold tracking-widest text-brand-200">
                  Outfit Match Score
                </div>
                <div className="text-4xl font-serif font-bold my-1">
                  {outfit.match_score}<span className="text-lg font-sans font-light">/100</span>
                </div>
                <div className="grid grid-cols-3 gap-1 pt-2 border-t border-white/20 text-[9px] text-brand-100">
                  <div>
                    <span className="block font-bold">{outfit.score_breakdown?.color_coordination}%</span>
                    <span>Colour</span>
                  </div>
                  <div>
                    <span className="block font-bold">{outfit.score_breakdown?.occasion_suitability}%</span>
                    <span>Occasion</span>
                  </div>
                  <div>
                    <span className="block font-bold">{outfit.score_breakdown?.style_compatibility}%</span>
                    <span>Style</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Product Pieces Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {outfit.items.map((item: any, idx: number) => (
                <div
                  key={idx}
                  className="bg-cream-50/50 rounded-2xl p-4 border border-brand-100 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] font-bold text-brand-600 uppercase tracking-wider block mb-2">
                      {item.category}
                    </span>
                    <img
                      src={item.product.primary_image || "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&q=80"}
                      alt={item.product.name}
                      className="w-full aspect-[3/4] object-cover rounded-xl mb-3 bg-white"
                    />
                    <h4 className="font-serif text-sm font-bold text-gray-900 line-clamp-1">
                      {item.product.name}
                    </h4>
                    <p className="text-[11px] text-gray-500 mt-1 leading-snug">
                      {item.role_in_outfit}
                    </p>
                  </div>
                  <div className="pt-3 mt-3 border-t border-brand-100 flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">
                      ₹{item.product.price.toLocaleString("en-IN")}
                    </span>
                    <button
                      onClick={() => addToCart(item.product.id, undefined, 1)}
                      className="p-1.5 rounded-lg bg-white text-brand-600 hover:bg-brand-50 border border-brand-200 transition-colors"
                      title="Add individual piece to bag"
                    >
                      <ShoppingBag className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Total and Add All CTA */}
            <div className="bg-brand-50 p-6 rounded-3xl border border-brand-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-xs text-gray-500 font-medium">Complete Coordinated Look:</span>
                <div className="flex items-baseline gap-3 mt-0.5">
                  <span className="font-sans text-2xl font-bold text-gray-900">
                    ₹{outfit.total_price.toLocaleString("en-IN")}
                  </span>
                  {outfit.savings > 0 && (
                    <span className="text-xs text-emerald-700 font-bold bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      You save ₹{outfit.savings.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>

              <button
                onClick={handleAddAllToCart}
                disabled={isAddingAll}
                className={`px-8 py-3.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md ${
                  addedSuccess
                    ? "bg-emerald-600 text-white"
                    : "bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:shadow-lg hover:shadow-brand-300"
                }`}
              >
                {addedSuccess ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Complete Outfit Added!</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add Complete Outfit to Cart</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
