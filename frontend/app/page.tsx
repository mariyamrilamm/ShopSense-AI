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
import { Sparkles, Loader2, Wand2 } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(true); // Always open side-by-side on desktop (Design A)
  const [selectedProduct, setSelectedProduct] = useState<ProductType | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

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

  // Fetch products from backend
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
    <div className="min-h-screen bg-cream-50/50 flex flex-col font-sans text-gray-900 selection:bg-brand-200">
      {/* Header */}
      <Header
        onSearchSubmit={handleSearchSubmit}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Main Container - Design A Layout: Storefront (Left) + Integrated Chatbot (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1720px] w-full mx-auto relative">
        {/* LEFT COLUMN: Fashion Shopping Website */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 w-full max-w-7xl mx-auto overflow-hidden">
          {/* Hero Banner */}
          <HeroBanner
            onShopNowClick={() => {
              document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
            }}
            onAskAiClick={() => setIsChatOpen(true)}
          />

          {/* Categories Bar */}
          <CategoryPills
            activeCategory={filters.category}
            onSelectCategory={(slug) => setFilters({ ...filters, category: slug })}
          />

          {/* Filter Bar */}
          <div id="products">
            <ProductFilters
              filters={filters}
              onChange={setFilters}
              onReset={() => setFilters(initialFilters)}
              totalResults={products.length}
            />
          </div>

          {/* Product Catalogue Grid */}
          <div className="min-h-[400px]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 space-y-3">
                <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
                <span className="text-sm text-gray-500 font-medium">
                  Loading verified pieces from live catalogue...
                </span>
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-brand-100 p-8">
                <div className="w-14 h-14 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center mx-auto mb-3">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h4 className="font-serif text-lg font-bold text-gray-900 mb-1">
                  No matching items found
                </h4>
                <p className="text-xs text-gray-500 max-w-sm mx-auto mb-4">
                  We couldn't find items matching your active filter criteria. Try adjusting the budget or colour filters.
                </p>
                <button
                  onClick={() => setFilters(initialFilters)}
                  className="px-5 py-2.5 bg-brand-500 text-white rounded-full text-xs font-semibold hover:bg-brand-600 transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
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

        {/* RIGHT COLUMN: Integrated AI Chatbot Panel (Design A) */}
        <ChatPanel
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          onViewProductDetails={setSelectedProduct}
          onLaunchTryOn={handleLaunchTryOn}
        />
      </div>

      {/* Floating Assistant Trigger (on mobile or when closed) */}
      {!isChatOpen && (
        <button
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-brand-500 to-brand-600 text-white p-4 rounded-full shadow-2xl hover:scale-105 transition-all flex items-center gap-2.5 group"
          title="Open ShopSense AI Assistant"
        >
          <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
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
