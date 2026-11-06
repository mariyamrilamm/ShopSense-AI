"use client";

import React from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

interface HeroBannerProps {
  onShopNowClick?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onShopNowClick }) => {
  return (
    <div className="relative overflow-hidden rounded-[28px] md:rounded-[36px] bg-gradient-to-r from-[#ffdbe4] via-[#fed4e0] to-[#fce3ea] shadow-sm mb-8 border border-[#f7ccd8]/60">
      
      {/* Decorative Floral Background Elements */}
      <div className="absolute top-0 left-0 w-44 h-44 bg-[radial-gradient(circle,_rgba(255,255,255,0.6)_0%,_transparent_70%)] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-64 h-64 bg-[radial-gradient(circle,_rgba(255,214,228,0.7)_0%,_transparent_70%)] pointer-events-none" />

      {/* Main Grid */}
      <div className="relative px-8 sm:px-12 lg:px-16 py-10 md:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          
          {/* Left Text Content */}
          <div className="lg:col-span-6 space-y-4 text-left z-10">
            {/* Heading matching visual reference */}
            <div className="space-y-0.5">
              <h1 className="font-serif text-3xl sm:text-4xl md:text-[46px] lg:text-[50px] font-bold text-gray-900 tracking-tight leading-[1.12]">
                Find Your
              </h1>
              <div className="flex items-baseline gap-2">
                <span className="font-script text-4xl sm:text-5xl md:text-[56px] text-[#e8437f] font-normal leading-none">
                  Perfect
                </span>
                <span className="font-serif text-3xl sm:text-4xl md:text-[46px] lg:text-[50px] font-bold text-gray-900 tracking-tight leading-none">
                  Style
                </span>
              </div>
            </div>

            {/* Subtitle matching visual reference */}
            <p className="text-xs sm:text-sm text-gray-700 max-w-md font-normal leading-relaxed pt-1">
              Discover outfits that match your personality, occasion and budget with your personal AI fashion assistant.
            </p>

            {/* Shop Now CTA Button */}
            <div className="pt-2">
              <button
                onClick={onShopNowClick || (() => {
                  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
                })}
                className="px-6 py-2.5 bg-[#e8437f] hover:bg-[#d6286a] text-white rounded-full text-xs sm:text-[13px] font-semibold hover:shadow-md transition-all flex items-center gap-2 group shadow-xs"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          {/* Right Image Composition */}
          <div className="lg:col-span-6 relative flex justify-center lg:justify-end items-center">
            <div className="relative max-w-sm sm:max-w-md w-full flex items-center justify-center">
              
              {/* Smiling Model with Baby Pink Dress and Roses */}
              <div className="relative w-72 sm:w-88 h-72 sm:h-88 rounded-[32px] overflow-hidden shadow-sm bg-gradient-to-tr from-[#ffe4ea] to-[#fed4e0]">
                <img
                  src="https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=900&q=85"
                  alt="ShopSense Smiling Model in Pink Dress with Roses"
                  className="w-full h-full object-cover object-top scale-105"
                />
              </div>

              {/* Hand-drawn Script "Dress Happier ♡" from reference image */}
              <div className="absolute top-3 right-1 sm:right-2 text-right pointer-events-none select-none z-10">
                <div className="font-script text-2xl sm:text-3xl lg:text-4xl text-gray-900 font-normal leading-tight">
                  Dress
                </div>
                <div className="font-script text-2xl sm:text-3xl lg:text-4xl text-gray-900 font-normal leading-tight">
                  Happier ♡
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Arrows on Carousel */}
      <button
        type="button"
        className="absolute left-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-700 hover:text-brand-600 flex items-center justify-center shadow-sm border border-brand-100 transition-all z-20"
        title="Previous Campaign"
      >
        <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
      </button>

      <button
        type="button"
        className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-700 hover:text-brand-600 flex items-center justify-center shadow-sm border border-brand-100 transition-all z-20"
        title="Next Campaign"
      >
        <ChevronRight className="w-4 h-4 stroke-[2.2]" />
      </button>
    </div>
  );
};
