"use client";

import React, { useState } from "react";
import { Heart, ShoppingBag, Star, Check } from "lucide-react";
import { useCart } from "@/lib/cartContext";
import { resolveMediaUrl, handleImageError } from "@/lib/api";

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
  is_trending?: boolean;
  material?: string;
  occasion: string;
  style_type: string;
  rating: number;
  total_reviews: number;
  primary_image?: string;
  available_colors: string[];
  available_sizes: string[];
  in_stock: boolean;
  total_available_stock: number;
  try_on_enabled?: boolean;
  garment_image?: string;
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
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const wishlisted = isWishlisted(product.id);

  // Formatted reviews count like "1.2k", "856", "720", "930" from image
  const formattedReviews =
    product.total_reviews >= 1000
      ? `${(product.total_reviews / 1000).toFixed(1)}k`
      : `${product.total_reviews}`;

  // Default color dots matching the image swatches if not enough
  const displayColors =
    product.available_colors && product.available_colors.length >= 3
      ? product.available_colors.slice(0, 3)
      : ["#f7a8b8", "#fcd5ce", "#e8437f"];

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

  return (
    <div
      onClick={() => onViewDetails && onViewDetails(product)}
      className="group bg-white rounded-[24px] border border-[#fbdbe4]/80 shadow-2xs hover:shadow-soft transition-all duration-300 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* Product Image Area matching the reference */}
      <div className="relative aspect-[3/4] bg-[#fff5f8] overflow-hidden">
        <img
          src={resolveMediaUrl(product.primary_image)}
          alt={product.name}
          onError={handleImageError}
          className="w-full h-full object-cover object-top group-hover:scale-103 transition-transform duration-500"
          loading="lazy"
        />

        {/* Trending Badge */}
        {product.is_trending && (
          <div className="absolute top-3 left-3 bg-[#e8437f] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-sm flex items-center gap-1 z-10 tracking-wide uppercase">
            <span>🔥</span>
            <span>Trending</span>
          </div>
        )}

        {/* Wishlist Heart Icon Circle Button on Top-Right */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center transition-all bg-white/90 hover:bg-white shadow-2xs ${
            wishlisted ? "text-[#e8437f]" : "text-gray-700 hover:text-[#e8437f]"
          }`}
          title="Wishlist"
        >
          <Heart className={`w-3.5 h-3.5 stroke-[1.8] ${wishlisted ? "fill-current" : ""}`} />
        </button>
      </div>

      {/* Card Content exactly matching reference image */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2">
        <div className="space-y-1">
          {/* Product Name */}
          <h4 className="font-sans text-[13px] sm:text-[14px] font-bold text-gray-900 line-clamp-1">
            {product.name}
          </h4>

          {/* Pricing: Selling Price and Original Price in light gray */}
          <div className="flex items-baseline gap-2">
            <span className="font-sans text-[15px] font-bold text-gray-900">
              ₹{product.price.toLocaleString("en-IN")}
            </span>
            {product.original_price > product.price && (
              <span className="text-xs text-gray-400 line-through font-normal">
                ₹{product.original_price.toLocaleString("en-IN")}
              </span>
            )}
          </div>

          {/* Rating with Star matching reference image e.g. ★ 4.7 (1.2k) */}
          <div className="flex items-center gap-1 text-[11px] text-amber-500 font-semibold">
            <Star className="w-3 h-3 fill-current text-amber-400" />
            <span>{product.rating}</span>
            <span className="text-gray-400 font-normal">({formattedReviews})</span>
          </div>
        </div>

        {/* Bottom Row: 3 Color Swatch Dots on Left, Add to Cart Pill on Right */}
        <div className="flex items-center justify-between pt-1">
          {/* Color Dots */}
          <div className="flex items-center gap-1.5">
            {displayColors.map((col, idx) => (
              <span
                key={idx}
                className="w-2.5 h-2.5 rounded-full border border-black/10 inline-block shadow-2xs"
                style={{
                  backgroundColor:
                    col.startsWith("#") ? col : idx === 0 ? "#f7a8b8" : idx === 1 ? "#fcd5ce" : "#e8437f",
                }}
              />
            ))}
          </div>

          {/* Add to Cart Pill Button matching image */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!product.in_stock || isAdding}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition-all ${
              addedSuccess
                ? "bg-emerald-600 text-white"
                : "bg-[#fde4ec] text-[#d6286a] hover:bg-[#fad2de] shadow-2xs"
            }`}
          >
            {addedSuccess ? (
              <>
                <Check className="w-3 h-3" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3 h-3 stroke-[2]" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
