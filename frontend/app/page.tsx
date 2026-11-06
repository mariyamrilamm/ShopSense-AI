"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HeroBanner } from "@/components/store/HeroBanner";
import { CategoryPills } from "@/components/store/CategoryPills";
import { ProductFilters, FilterState } from "@/components/store/ProductFilters";
import { ProductCard, ProductType } from "@/components/store/ProductCard";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { CartDrawer } from "@/components/store/CartDrawer";
import { ProductModal } from "@/components/store/ProductModal";
import { AuthModal } from "@/components/store/AuthModal";
import { Sparkles, Loader2, Filter, ArrowRight } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<ProductType | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const initialFilters: FilterState = {
    category: null,
    minPrice: 0,
    maxPrice: 6000,
    color: null,
    size: null,
    occasion: null,
    inStockOnly: false,
    sortBy: "popular",
  };

  const [filters, setFilters] = useState<FilterState>(initialFilters);

  // Load products from backend
  const loadProducts = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.category) params.append("category", filters.category);
      if (filters.maxPrice < 6000) params.append("max_price", filters.maxPrice.toString());
      if (filters.color) params.append("color", filters.color);
      if (filters.size) params.append("size", filters.size);
      if (filters.occasion) params.append("occasion", filters.occasion);
      if (filters.inStockOnly) params.append("in_stock_only", "true");
      if (filters.sortBy) params.append("sort_by", filters.sortBy);

      const queryStr = params.toString() ? `?${params.toString()}` : "";
      const data = await fetchApi<ProductType[]>(`/products${queryStr}`);
      setProducts(data || []);
    } catch (err) {
      console.error("Failed to load products:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [filters]);

  const handleSearchSubmit = (query: string) => {
    setIsLoading(true);
    fetchApi<ProductType[]>(`/products?search=${encodeURIComponent(query)}`)
      .then((data) => setProducts(data || []))
      .catch((err) => console.error("Search error:", err))
      .finally(() => setIsLoading(false));
  };

  const handleLaunchTryOn = (product: ProductType) => {
    router.push(`/virtual-try-on?productId=${product.id}`);
  };

  return (
    <div className="min-h-screen bg-[#fdf1f4] flex flex-col font-sans text-gray-900 selection:bg-brand-200">
      {/* Header matching visual reference */}
      <Header
        onSearchSubmit={handleSearchSubmit}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Main Container - Design A: Storefront (Left) + Integrated AI Chatbot (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1720px] w-full mx-auto px-2 sm:px-4 lg:px-6 relative gap-4">
        
        {/* LEFT COLUMN: Fashion Shopping Website */}
        <main className="flex-1 py-4 sm:py-6 overflow-hidden">
          {/* Hero Banner with Dress Happier ♡ & Find Your Perfect Style */}
          <HeroBanner
            onShopNowClick={() => {
              document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
            }}
          />

          {/* Categories Pill Bar */}
          <CategoryPills
            activeCategory={filters.category}
            onSelectCategory={(slug) => setFilters({ ...filters, category: slug })}
          />

          {/* New Arrivals Section Header matching reference */}
          <div id="products" className="flex items-center justify-between mb-4 px-1">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-1.5">
              <span>New Arrivals</span>
              <span className="text-amber-400">✨</span>
            </h2>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="text-xs text-gray-600 hover:text-[#d6286a] flex items-center gap-1 font-medium bg-white px-2.5 py-1 rounded-full border border-brand-200 shadow-2xs"
              >
                <Filter className="w-3 h-3" />
                <span>{showFilters ? "Hide Filters" : "Filter & Sort"}</span>
              </button>

              <button
                onClick={() => setFilters(initialFilters)}
                className="text-xs font-semibold text-[#d6286a] hover:underline flex items-center gap-0.5"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Optional Expanded Filter Drawer */}
          {showFilters && (
            <ProductFilters
              filters={filters}
              onChange={setFilters}
              onReset={() => setFilters(initialFilters)}
              totalResults={products.length}
            />
          )}

          {/* Product Catalogue Grid (4 columns matching reference image) */}
          <div className="min-h-[400px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 space-y-3">
                <Loader2 className="w-8 h-8 text-[#e8437f] animate-spin" />
                <span className="text-xs text-gray-500 font-medium">
                  Loading verified pieces from live catalogue...
                </span>
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-brand-100 p-8 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center mx-auto mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h4 className="font-serif text-base font-bold text-gray-900 mb-1">
                  No matching garments found
                </h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mb-4">
                  Try adjusting the active filters or explore our all new arrivals.
                </p>
                <button
                  onClick={() => setFilters(initialFilters)}
                  className="px-5 py-2 bg-[#e8437f] text-white rounded-full text-xs font-semibold hover:bg-[#d6286a] transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4.5">
                {products.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    onViewDetails={setSelectedProduct}
                    onLaunchTryOn={handleLaunchTryOn}
                  />
                ))}
              </div>
            )}
          </div>
        </main>

        {/* RIGHT COLUMN: Integrated AI Chatbot Panel matching reference */}
        <ChatPanel
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          onViewProductDetails={setSelectedProduct}
          onLaunchTryOn={handleLaunchTryOn}
        />
      </div>

      {/* Floating Assistant Trigger (when panel is closed on mobile) */}
      {!isChatOpen && (
        <button
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 bg-[#e8437f] hover:bg-[#d6286a] text-white p-3.5 rounded-full shadow-lg hover:scale-105 transition-all flex items-center gap-2"
          title="Open ShopSense AI Assistant"
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-xs font-bold hidden sm:inline">Ask AI Assistant</span>
        </button>
      )}

      {/* Modals & Drawers */}
      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onLaunchTryOn={handleLaunchTryOn}
      />
      <CartDrawer />
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* Footer */}
      <Footer />
    </div>
  );
}
