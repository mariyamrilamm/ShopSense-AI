"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, Wand2, ShieldCheck, Heart } from "lucide-react";

interface HeroBannerProps {
  onShopNowClick?: () => void;
  onAskAiClick?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onShopNowClick, onAskAiClick }) => {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-50 via-cream-50 to-blush-light border border-brand-200/60 shadow-soft-lg mb-10">
      {/* Decorative Pastel Glows */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-brand-200/50 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-pink-100/60 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Content */}
          <div className="lg:col-span-7 space-y-6 text-left">
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 backdrop-blur-md border border-brand-200 text-brand-700 text-xs font-semibold shadow-sm">
              <Sparkles className="w-4 h-4 text-brand-500 animate-spin-slow" />
              <span>Autumn/Festive Collection 2026 Live</span>
            </div>

            {/* Main Heading */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 tracking-tight leading-[1.15]">
              Find Your <br />
              <span className="bg-gradient-to-r from-brand-600 via-pink-600 to-brand-400 bg-clip-text text-transparent">
                Perfect Style
              </span>
            </h1>

            {/* Exact Required Description */}
            <p className="text-base sm:text-lg text-gray-600 max-w-xl font-normal leading-relaxed">
              Discover outfits that match your personality, occasion and budget with your personal AI fashion assistant.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onShopNowClick || (() => {
                  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
                })}
                className="px-7 py-3.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-sm font-semibold hover:shadow-lg hover:shadow-brand-300/60 hover:-translate-y-0.5 transition-all flex items-center gap-2 group"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={onAskAiClick}
                className="px-6 py-3.5 bg-white text-brand-700 border border-brand-200 rounded-full text-sm font-semibold hover:bg-brand-50 hover:border-brand-300 transition-all flex items-center gap-2 shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-brand-500" />
                <span>Ask AI Stylist</span>
              </button>

              <Link
                href="/virtual-try-on"
                className="px-5 py-3.5 text-gray-600 hover:text-brand-600 text-sm font-medium transition-colors flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4 text-brand-400" />
                <span>Try Virtual Try-On</span>
              </Link>
            </div>

            {/* Trust Badges */}
            <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-gray-500 font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                100% Verified Real Inventory
              </span>
              <span className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-brand-500" />
                Curated Blush & Pastel Aesthetics
              </span>
            </div>
          </div>

          {/* Right Fashion Imagery Composition */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-sm lg:max-w-none">
              {/* Main Card Image */}
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white aspect-[3/4] bg-brand-100 group">
                <img
                  src="https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800&q=80"
                  alt="ShopSense Luxury Campaign"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                
                {/* Floating Tag */}
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <span className="bg-brand-500/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                    Trending This Week
                  </span>
                  <h3 className="font-serif text-xl font-bold mt-2 text-white">
                    Blush Rose Pleated Midi
                  </h3>
                  <div className="flex items-center justify-between mt-1 text-sm font-semibold">
                    <span>₹1,899</span>
                    <span className="text-white/80 line-through text-xs font-normal">₹2,799</span>
                  </div>
                </div>
              </div>

              {/* Floating Mini Card 1: AI Match Badge */}
              <div className="absolute -top-4 -left-6 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl shadow-soft-lg border border-brand-100 hidden sm:flex items-center gap-3 animate-float">
                <div className="w-9 h-9 rounded-xl bg-brand-100 flex items-center justify-center text-brand-600">
                  <Sparkles className="w-5 h-5 text-brand-500" />
                </div>
                <div>
                  <div className="text-[11px] font-bold text-gray-800">98% Style Match</div>
                  <div className="text-[10px] text-brand-600">Perfect for Birthday Dinners</div>
                </div>
              </div>

              {/* Floating Mini Card 2: Virtual Try-On Badge */}
              <div className="absolute -bottom-4 -right-4 bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-soft-lg border border-brand-100 hidden sm:flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wand2 className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="text-[11px] font-bold text-gray-800">Virtual Try-On Ready</div>
                  <div className="text-[10px] text-gray-500">Neural Garment Fitting</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
