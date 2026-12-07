"use client";

import React, { useState } from "react";
import { X, Star, ShoppingBag, Wand2, Heart, Check, ShieldCheck, Truck } from "lucide-react";
import { ProductType } from "./ProductCard";
import { useCart } from "@/lib/cartContext";
import { resolveMediaUrl, handleImageError } from "@/lib/api";

interface ProductModalProps {
  product: ProductType | null;
  onClose: () => void;
  onLaunchTryOn: (product: ProductType) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  onClose,
  onLaunchTryOn,
}) => {
  const { addToCart, toggleWishlist, isWishlisted } = useCart();
  const [selectedSize, setSelectedSize] = useState<string>(
    product?.available_sizes[0] || "Standard"
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    product?.available_colors[0] || "Signature"
  );
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);

  if (!product) return null;

  const wishlisted = isWishlisted(product.id);

  const handleAddToCart = async () => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-brand-100 overflow-hidden my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 text-gray-500 hover:text-gray-900 flex items-center justify-center shadow-md transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Image */}
          <div className="relative aspect-[3/4] bg-cream-50 overflow-hidden">
            <img
              src={resolveMediaUrl(product.primary_image)}
              alt={product.name}
              onError={handleImageError}
              className="w-full h-full object-cover object-center"
            />
            {product.discount_percent > 0 && (
              <span className="absolute top-4 left-4 bg-brand-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
                {Math.round(product.discount_percent)}% OFF
              </span>
            )}
          </div>

          {/* Details */}
          <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              {/* Category & Rating */}
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-brand-600 font-semibold uppercase tracking-wider">
                  {product.category_name || "Couture Collection"}
                </span>
                <div className="flex items-center gap-1 text-amber-500 font-bold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>{product.rating}</span>
                  <span className="text-gray-400 font-normal">({product.total_reviews} reviews)</span>
                </div>
              </div>

              {/* Title & SKU */}
              <h2 className="font-serif text-2xl font-bold text-gray-900 leading-tight">
                {product.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="text-[11px] text-gray-500 font-mono">
                  SKU: {product.sku} | Occasion: {product.occasion} {product.material ? `| Material: ${product.material}` : ""}
                </span>
                {product.is_trending && (
                  <span className="bg-[#e8437f] text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs uppercase tracking-wide">
                    🔥 Trending
                  </span>
                )}
              </div>

              {/* Price */}
              <div className="flex items-baseline gap-3 mt-4">
                <span className="font-sans text-2xl font-bold text-gray-900">
                  ₹{product.price.toLocaleString("en-IN")}
                </span>
                {product.original_price > product.price && (
                  <span className="text-sm text-gray-400 line-through">
                    ₹{product.original_price.toLocaleString("en-IN")}
                  </span>
                )}
                <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full">
                  Verified Real Inventory
                </span>
              </div>

              {/* Description */}
              <p className="text-xs text-gray-600 leading-relaxed mt-4">
                {product.description}
              </p>

              {/* Colors */}
              {product.available_colors.length > 0 && (
                <div className="mt-4">
                  <span className="text-xs font-bold text-gray-800 block mb-1.5">
                    Select Colour: <span className="font-normal text-brand-600">{selectedColor}</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.available_colors.map((c) => (
                      <button
                        key={c}
                        onClick={() => setSelectedColor(c)}
                        className={`text-xs px-3 py-1 rounded-full border transition-all ${
                          selectedColor === c
                            ? "border-brand-500 bg-brand-50 text-brand-700 font-semibold shadow-xs"
                            : "border-gray-200 text-gray-600 hover:border-brand-300"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sizes */}
              {product.available_sizes.length > 0 && (
                <div className="mt-4">
                  <span className="text-xs font-bold text-gray-800 block mb-1.5">
                    Select Size: <span className="font-normal text-brand-600">{selectedSize}</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {product.available_sizes.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSelectedSize(s)}
                        className={`w-9 h-9 rounded-xl text-xs font-semibold border flex items-center justify-center transition-all ${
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

              {/* Stock info */}
              <div className="mt-4 text-xs font-medium">
                {product.total_available_stock <= 0 ? (
                  <span className="text-red-500">Currently out of stock</span>
                ) : product.total_available_stock <= 5 ? (
                  <span className="text-amber-600">
                    Hurry! Only {product.total_available_stock} units left in stock.
                  </span>
                ) : (
                  <span className="text-emerald-600 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> In Stock & Ready to Ship
                  </span>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-4 border-t border-brand-100">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleAddToCart}
                  disabled={!product.in_stock || isAdding}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    addedSuccess
                      ? "bg-emerald-600 text-white"
                      : product.in_stock
                      ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:shadow-lg hover:shadow-brand-200"
                      : "bg-gray-200 text-gray-400 cursor-not-allowed"
                  }`}
                >
                  {addedSuccess ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                  <span>{addedSuccess ? "Added to Bag" : "Add to Shopping Bag"}</span>
                </button>

                {Boolean(product.try_on_enabled) && (
                  <button
                    onClick={() => {
                      onClose();
                      onLaunchTryOn(product);
                    }}
                    className="py-3 px-4 rounded-2xl text-xs font-bold bg-white text-brand-700 border border-brand-300 hover:bg-brand-50 transition-colors flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Wand2 className="w-4 h-4 text-brand-500" />
                    <span>Launch Virtual Try-On</span>
                  </button>
                )}
              </div>

              {/* Delivery and Guarantee notes */}
              <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-500 pt-2">
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-brand-500" />
                  <span>Complimentary Shipping</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>7-Day Easy Returns</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
