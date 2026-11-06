"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Wand2, Star, Eye, Check } from "lucide-react";
import { useCart } from "@/lib/cartContext";

export interface ProductType {
  id: number;
  name: string;
  slug: string;
  description: string;
  category_id: number;
  category_name?: string;
  price: number;
  original_price: number;
  discount_percent: number;
  sku: string;
  is_active: boolean;
  occasion: string;
  style_type: string;
  rating: number;
  total_reviews: number;
  primary_image?: string;
  available_colors: string[];
  available_sizes: string[];
  in_stock: boolean;
  total_available_stock: number;
  created_at: string;
}

interface ProductCardProps {
  product: ProductType;
  onViewDetails?: (product: ProductType) => void;
  onLaunchTryOn?: (product: ProductType) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onViewDetails,
  onLaunchTryOn,
}) => {
  const { addToCart, toggleWishlist, isWishlisted } = useCart();
  const [selectedSize, setSelectedSize] = useState<string>(
    product.available_sizes[0] || "Standard"
  );
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const wishlisted = isWishlisted(product.id);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAdding(true);
    try {
      await addToCart(product.id, undefined, 1);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 2000);
    } finally {
      setIsAdding(false);
    }
  };

  const handleTryOn = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onLaunchTryOn) {
      onLaunchTryOn(product);
    }
  };

  return (
    <div
      onClick={() => onViewDetails && onViewDetails(product)}
      className="group relative bg-white rounded-3xl border border-brand-100/80 shadow-soft hover:shadow-soft-xl transition-all duration-300 flex flex-col overflow-hidden cursor-pointer hover:-translate-y-1"
    >
      {/* Product Image Area */}
      <div className="relative aspect-[4/5] bg-cream-50 overflow-hidden">
        <img
          src={product.primary_image || "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=600&q=80"}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Discount Badge */}
        {product.discount_percent > 0 && (
          <div className="absolute top-3 left-3 bg-brand-500 text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow-sm">
            {Math.round(product.discount_percent)}% OFF
          </div>
        )}

        {/* Occasion / Style Pill */}
        <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-md text-gray-700 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-brand-100 shadow-sm">
          {product.occasion}
        </div>

        {/* Action Buttons Overlay */}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          {/* Wishlist Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-md ${
              wishlisted
                ? "bg-brand-500 text-white"
                : "bg-white/90 text-gray-600 hover:text-brand-500 hover:bg-white"
            }`}
            title="Add to Wishlist"
          >
            <Heart className={`w-4 h-4 ${wishlisted ? "fill-current" : ""}`} />
          </button>

          {/* Quick View Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails && onViewDetails(product);
            }}
            className="w-8 h-8 rounded-full bg-white/90 text-gray-600 hover:text-brand-600 hover:bg-white flex items-center justify-center transition-all shadow-md opacity-0 group-hover:opacity-100"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Rating and Stock */}
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <div className="flex items-center gap-1 text-amber-500 font-semibold">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{product.rating}</span>
              <span className="text-gray-400 font-normal">({product.total_reviews})</span>
            </div>

            {/* Stock Availability */}
            {product.total_available_stock <= 0 ? (
              <span className="text-red-500 font-bold">Out of Stock</span>
            ) : product.total_available_stock <= 5 ? (
              <span className="text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded-full">
                Only {product.total_available_stock} left!
              </span>
            ) : (
              <span className="text-emerald-600 font-medium">In Stock</span>
            )}
          </div>

          {/* Product Name */}
          <h4 className="font-serif text-base font-bold text-gray-900 group-hover:text-brand-600 transition-colors line-clamp-1">
            {product.name}
          </h4>

          {/* Description snippet */}
          <p className="text-xs text-gray-500 line-clamp-2 mt-1 leading-relaxed">
            {product.description}
          </p>

          {/* Colours Available */}
          {product.available_colors.length > 0 && (
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-gray-400 font-medium">Colours:</span>
              {product.available_colors.slice(0, 3).map((col) => (
                <span
                  key={col}
                  className="text-[10px] bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full font-medium border border-brand-100"
                >
                  {col}
                </span>
              ))}
              {product.available_colors.length > 3 && (
                <span className="text-[10px] text-gray-400">+{product.available_colors.length - 3}</span>
              )}
            </div>
          )}

          {/* Sizes Available */}
          {product.available_sizes.length > 0 && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-gray-400 font-medium">Sizes:</span>
              <div className="flex items-center gap-1">
                {product.available_sizes.map((sz) => (
                  <button
                    key={sz}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSize(sz);
                    }}
                    className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                      selectedSize === sz
                        ? "bg-brand-500 text-white border-brand-500"
                        : "bg-white text-gray-600 border-gray-200 hover:border-brand-300"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Pricing and Action Buttons */}
        <div className="pt-4 mt-3 border-t border-brand-50 space-y-2.5">
          {/* Price display */}
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-gray-900 font-sans">
              ₹{product.price.toLocaleString("en-IN")}
            </span>
            {product.original_price > product.price && (
              <span className="text-xs text-gray-400 line-through">
                ₹{product.original_price.toLocaleString("en-IN")}
              </span>
            )}
          </div>

          {/* Action Buttons Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleAddToCart}
              disabled={!product.in_stock || isAdding}
              className={`py-2 px-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm ${
                addedSuccess
                  ? "bg-emerald-600 text-white"
                  : product.in_stock
                  ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:shadow-md hover:shadow-brand-200"
                  : "bg-gray-200 text-gray-400 cursor-not-allowed"
              }`}
            >
              {addedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>

            <button
              onClick={handleTryOn}
              className="py-2 px-3 rounded-2xl text-xs font-semibold bg-white text-brand-700 border border-brand-200 hover:bg-brand-50 hover:border-brand-300 transition-colors flex items-center justify-center gap-1 shadow-sm"
              title="Try in AI Virtual Try-On Studio"
            >
              <Wand2 className="w-3.5 h-3.5 text-brand-500" />
              <span>Try-On</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
