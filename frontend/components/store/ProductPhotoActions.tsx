"use client";

import React from "react";
import { Heart, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cartContext";

interface ProductPhotoActionsProps {
  productId: number;
  inStock: boolean;
  compact?: boolean;
  stopPropagation?: boolean;
}

export const ProductPhotoActions: React.FC<ProductPhotoActionsProps> = ({
  productId,
  inStock,
  compact = false,
  stopPropagation = true,
}) => {
  const { addToCart, toggleWishlist, isWishlisted } = useCart();
  const wishlisted = isWishlisted(productId);
  const buttonSize = compact ? "w-8 h-8" : "w-10 h-10";
  const iconSize = compact ? "w-4 h-4" : "w-5 h-5";

  const stopClick = (event: React.MouseEvent) => {
    if (stopPropagation) event.stopPropagation();
  };

  return (
    <div className="absolute top-2.5 right-2.5 z-[50] flex flex-col gap-2 pointer-events-auto">
      <button
        type="button"
        onClick={(event) => {
          stopClick(event);
          void toggleWishlist(productId);
        }}
        className={`relative z-[51] ${buttonSize} rounded-full bg-white text-gray-800 shadow-[0_2px_8px_rgba(0,0,0,0.22)] ring-1 ring-black/10 flex items-center justify-center hover:text-[#e8437f] ${wishlisted ? "text-[#e8437f]" : ""}`}
        title={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
      >
        <Heart className={`${iconSize} stroke-[2] ${wishlisted ? "fill-[#e8437f]" : ""}`} />
      </button>
      <button
        type="button"
        onClick={async (event) => {
          stopClick(event);
          if (!inStock) {
            alert("Out of stock");
            return;
          }
          try {
            await addToCart(productId);
          } catch (error: any) {
            alert(error?.message || "Out of stock");
          }
        }}
        className={`relative z-[51] ${buttonSize} rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.22)] ring-1 ring-black/10 flex items-center justify-center ${inStock ? "text-gray-800 hover:text-[#d6286a]" : "text-gray-400 cursor-not-allowed"}`}
        title={inStock ? "Add to cart" : "Out of stock"}
        aria-label={inStock ? "Add to cart" : "Out of stock"}
      >
        <ShoppingBag className={`${iconSize} stroke-[2]`} />
      </button>
    </div>
  );
};
