"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Sparkles, Calendar, MapPin, Palette, ArrowRight } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { ProductCard, ProductType } from "@/components/store/ProductCard";
import { useRouter } from "next/navigation";

interface Festival {
  id: number;
  name: string;
  slug: string;
  description: string;
  start_date: string;
  end_date: string;
  region: string;
  suggested_colors: string[];
  suggested_styles: string[];
  image_url: string;
  featured_products: ProductType[];
}

export default function FestivePage() {
  const router = useRouter();
  const [festivals, setFestivals] = useState<Festival[]>([]);
  const [activeFestival, setActiveFestival] = useState<Festival | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchApi<Festival[]>("/festivals/upcoming")
      .then((data) => {
        setFestivals(data);
        if (data.length > 0) setActiveFestival(data[0]);
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, []);

  const formatDateRange = (start: string, end: string) => {
    const s = new Date(start);
    const e = new Date(end);
    return `${s.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${e.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span>Festival Fashion Engine</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900">
            Festive Couture & Celebrations
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Curated festive ensembles for India’s vibrant celebrations. Verified auspicious palettes, handcrafted silks, and festive silhouettes.
          </p>
        </div>

        {/* Festival Tabs / Selection Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {festivals.map((f) => {
            const isSelected = activeFestival?.id === f.id;
            return (
              <div
                key={f.id}
                onClick={() => setActiveFestival(f)}
                className={`relative rounded-3xl p-5 border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-white border-brand-500 shadow-soft-lg ring-2 ring-brand-400"
                    : "bg-white/80 border-brand-100 hover:border-brand-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-gray-500 mb-2">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-brand-500" />
                    <span>{formatDateRange(f.start_date, f.end_date)}</span>
                  </span>
                  <span className="flex items-center gap-1 font-medium text-brand-600">
                    <MapPin className="w-3 h-3" />
                    <span>{f.region}</span>
                  </span>
                </div>

                <h3 className="font-serif text-lg font-bold text-gray-900 mb-1">{f.name}</h3>
                <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed mb-3">
                  {f.description}
                </p>

                {/* Colors preview */}
                <div className="flex flex-wrap gap-1">
                  {f.suggested_colors.slice(0, 3).map((c) => (
                    <span
                      key={c}
                      className="text-[10px] bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full font-medium"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Spotlight Active Festival Section */}
        {activeFestival && (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-brand-100 shadow-soft space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-brand-100 pb-8">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                  <span>Verified Festive Collection</span>
                </div>
                <h2 className="font-serif text-3xl font-bold text-gray-900">
                  {activeFestival.name}
                </h2>
                <p className="text-sm text-gray-600 leading-relaxed max-w-2xl">
                  {activeFestival.description}
                </p>

                {/* Recommended Colors & Styles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="bg-cream-50 p-3.5 rounded-2xl border border-brand-100">
                    <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5 mb-2">
                      <Palette className="w-4 h-4 text-brand-500" />
                      <span>Auspicious Colors:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeFestival.suggested_colors.map((col) => (
                        <span key={col} className="text-xs bg-white text-gray-700 px-2.5 py-1 rounded-full border border-brand-200">
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="bg-cream-50 p-3.5 rounded-2xl border border-brand-100">
                    <span className="text-xs font-bold text-gray-800 flex items-center gap-1.5 mb-2">
                      <Sparkles className="w-4 h-4 text-brand-500" />
                      <span>Trending Festive Styles:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeFestival.suggested_styles.map((st) => (
                        <span key={st} className="text-xs bg-white text-gray-700 px-2.5 py-1 rounded-full border border-brand-200">
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="aspect-[4/3] rounded-3xl overflow-hidden shadow-lg border-2 border-brand-100">
                  <img
                    src={activeFestival.image_url}
                    alt={activeFestival.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Featured Festival Garments */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-serif text-xl font-bold text-gray-900">
                  Featured {activeFestival.name} Pieces
                </h3>
                <span className="text-xs text-brand-600 font-medium">
                  {activeFestival.featured_products?.length || 0} Curated Outfits
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {activeFestival.featured_products?.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    onLaunchTryOn={() => router.push(`/virtual-try-on?productId=${prod.id}`)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
