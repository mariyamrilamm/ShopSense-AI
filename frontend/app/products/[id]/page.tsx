"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { 
  Star, ShoppingBag, Wand2, Heart, ShieldCheck, 
  Truck, ArrowLeft, Check, Sparkles, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useCart } from "@/lib/cartContext";
import { ProductType } from "@/components/store/ProductCard";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id;
  const { addToCart, toggleWishlist, isWishlisted } = useCart();

  const [product, setProduct] = useState<any | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  useEffect(() => {
    if (!productId) return;
    setIsLoading(true);
    fetchApi<any>(`/products/${productId}`)
      .then((data) => {
        setProduct(data);
        if (data.images && data.images.length > 0) {
          setSelectedImage(data.images[0].image_url);
        } else if (data.primary_image) {
          setSelectedImage(data.primary_image);
        }
        if (data.available_sizes && data.available_sizes.length > 0) {
          setSelectedSize(data.available_sizes[0]);
        }
        if (data.available_colors && data.available_colors.length > 0) {
          setSelectedColor(data.available_colors[0]);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, [productId]);

  const handleAddToCart = async () => {
    if (!product) return;
    setIsAdding(true);
    try {
      await addToCart(product.id, undefined, 1);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 2000);
    } catch (err: any) {
      alert(err?.message || "This item is out of stock.");
    } finally {
      setIsAdding(false);
    }
  };

  if (isLoading || !product) {
    return (
      <div className="min-h-screen bg-cream-50 flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
        </div>
        <Footer />
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* Back Link */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-600 mb-6 font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to catalogue</span>
        </button>

        <div className="bg-white rounded-3xl border border-brand-100 shadow-soft overflow-hidden p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left: Gallery */}
            <div className="lg:col-span-6 space-y-4">
              <div className="aspect-[3/4] rounded-3xl overflow-hidden bg-cream-50 border border-brand-100 shadow-sm relative group">
                <img
                  src={selectedImage || product.primary_image}
                  alt={product.name}
                  className="w-full h-full object-cover object-center"
                />
                {product.discount_percent > 0 && (
                  <span className="absolute top-4 left-4 bg-brand-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
                    {Math.round(product.discount_percent)}% OFF
                  </span>
                )}
                <button
                  onClick={() => toggleWishlist(product.id)}
                  className={`absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center shadow-md transition-all ${
                    wishlisted ? "bg-brand-500 text-white" : "bg-white/90 text-gray-600 hover:text-brand-500"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${wishlisted ? "fill-current" : ""}`} />
                </button>
              </div>

              {/* Thumbnails */}
              {product.images && product.images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {product.images.map((img: any) => (
                    <button
                      key={img.id}
                      onClick={() => setSelectedImage(img.image_url)}
                      className={`w-20 aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all ${
                        selectedImage === img.image_url
                          ? "border-brand-500 ring-2 ring-brand-200"
                          : "border-gray-200 opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={img.image_url} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Details & Buying */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-brand-600 font-bold uppercase tracking-wider">
                    {product.category?.name || product.category_name}
                  </span>
                  <div className="flex items-center gap-1 text-amber-500 font-bold">
                    <Star className="w-4 h-4 fill-current" />
                    <span>{product.rating}</span>
                    <span className="text-gray-400 font-normal">({product.total_reviews} reviews)</span>
                  </div>
                </div>

                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
                  {product.name}
                </h1>

                <div className="text-xs text-gray-400 font-mono">
                  SKU: {product.sku} | Occasion: {product.occasion}
                </div>

                {/* Price */}
                <div className="flex items-baseline gap-3 pt-2">
                  <span className="font-sans text-3xl font-bold text-gray-900">
                    ₹{product.price.toLocaleString("en-IN")}
                  </span>
                  {product.original_price > product.price && (
                    <span className="text-base text-gray-400 line-through">
                      ₹{product.original_price.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
                    In Stock & Verified
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-2">
                  {product.description}
                </p>

                {/* Colours */}
                {product.available_colors && product.available_colors.length > 0 && (
                  <div className="pt-2">
                    <span className="text-xs font-bold text-gray-800 block mb-2">
                      Colour: <span className="text-brand-600 font-normal">{selectedColor}</span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {product.available_colors.map((c: string) => (
                        <button
                          key={c}
                          onClick={() => setSelectedColor(c)}
                          className={`text-xs px-3.5 py-1.5 rounded-full border transition-all ${
                            selectedColor === c
                              ? "bg-brand-500 text-white border-brand-500 font-semibold shadow-xs"
                              : "bg-white text-gray-700 border-gray-200 hover:border-brand-300"
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sizes */}
                {product.available_sizes && product.available_sizes.length > 0 && (
                  <div className="pt-2">
                    <span className="text-xs font-bold text-gray-800 block mb-2">
                      Select Size: <span className="text-brand-600 font-normal">{selectedSize}</span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {product.available_sizes.map((s: string) => (
                        <button
                          key={s}
                          onClick={() => setSelectedSize(s)}
                          className={`w-10 h-10 rounded-xl text-xs font-semibold border flex items-center justify-center transition-all ${
                            selectedSize === s
                              ? "bg-brand-500 text-white border-brand-500 shadow-xs"
                              : "bg-white text-gray-700 border-gray-200 hover:border-brand-300"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-6 border-t border-brand-100 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={handleAddToCart}
                    disabled={!product.in_stock || isAdding}
                    className={`py-3.5 px-6 rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm ${
                      addedSuccess
                        ? "bg-emerald-600 text-white"
                        : product.in_stock
                        ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:shadow-lg hover:shadow-brand-300"
                        : "bg-gray-200 text-gray-400 cursor-not-allowed"
                    }`}
                  >
                    {addedSuccess ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                    <span>{addedSuccess ? "Added to Bag" : "Add to Shopping Bag"}</span>
                  </button>

                  {Boolean(product.try_on_enabled) && (
                    <button
                      onClick={() => router.push(`/virtual-try-on?productId=${product.id}`)}
                      className="py-3.5 px-6 rounded-2xl text-xs font-bold uppercase tracking-wider bg-white text-brand-700 border border-brand-300 hover:bg-brand-50 transition-colors flex items-center justify-center gap-2 shadow-xs"
                    >
                      <Wand2 className="w-4 h-4 text-brand-500" />
                      <span>Try In Virtual Try-On</span>
                    </button>
                  )}
                </div>

                {/* Guarantees */}
                <div className="grid grid-cols-2 gap-4 text-xs text-gray-500 pt-2">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-brand-500" />
                    <span>Free Shipping Pan-India</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>Authentic Verified Stock</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
