"use client";

import React from "react";
import { Heart, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/lib/cartContext";
import { resolveMediaUrl, handleImageError } from "@/lib/api";

export const WishlistDrawer: React.FC = () => {
  const { isWishlistOpen, setIsWishlistOpen, wishlistItems, wishlistIds, removeFromWishlist, moveWishlistToCart } = useCart();

  if (!isWishlistOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div onClick={() => setIsWishlistOpen(false)} className="absolute inset-0 bg-black/40" />
      <div className="fixed inset-y-0 right-0 w-screen max-w-md bg-white shadow-2xl flex flex-col">
        <div className="p-5 border-b border-brand-100 flex items-center justify-between bg-brand-50/50">
          <div className="flex items-center gap-2 font-bold font-serif text-lg">
            <Heart className="w-5 h-5 text-brand-500" />
            <span>Wishlist ({wishlistItems.length || wishlistIds.length})</span>
          </div>
          <button onClick={() => setIsWishlistOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-600" title="Close wishlist">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {wishlistItems.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Heart className="w-12 h-12 mx-auto mb-3 text-brand-200" />
              <p className="text-sm">No saved items yet.</p>
            </div>
          ) : wishlistItems.map((item) => (
            <div key={item.product_id} className="flex items-center gap-3 p-3 border border-brand-100 rounded-xl">
              <img src={resolveMediaUrl(item.product_image)} alt={item.product_name} onError={handleImageError} className="w-16 h-20 object-cover rounded-lg bg-brand-50" />
              <div className="flex-1 min-w-0">
                <h5 className="text-sm font-bold text-gray-900 truncate">{item.product_name}</h5>
                <p className="text-xs text-gray-600 mt-1">₹{item.price.toLocaleString("en-IN")}</p>
                {!item.in_stock && <p className="text-xs text-red-600 mt-1">Out of stock</p>}
              </div>
              <div className="flex flex-col gap-2">
                <button disabled={!item.in_stock} onClick={() => moveWishlistToCart(item.product_id)} className="p-2 rounded-lg bg-brand-500 text-white disabled:bg-gray-300" title="Move to cart">
                  <ShoppingBag className="w-4 h-4" />
                </button>
                <button onClick={() => removeFromWishlist(item.product_id)} className="p-2 rounded-lg text-gray-400 hover:text-red-600" title="Remove from wishlist">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
