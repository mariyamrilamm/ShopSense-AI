"use client";

import React, { useState } from "react";
import { X, Trash2, ShoppingBag, ArrowRight, CheckCircle2, Plus, Minus } from "lucide-react";
import { useCart } from "@/lib/cartContext";
import { useAuth } from "@/lib/authContext";
import { fetchApi } from "@/lib/api";

export const CartDrawer: React.FC = () => {
  const { isCartOpen, setIsCartOpen, items, subtotal, removeFromCart, refreshCart, updateCartItem, cartError } = useCart();
  const { user } = useAuth();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderComplete, setOrderComplete] = useState<string | null>(null);

  if (!isCartOpen) return null;

  const handleCheckout = async () => {
    if (!user) {
      alert("Please sign in or register to complete your order.");
      return;
    }

    setIsCheckingOut(true);
    try {
      const res = await fetchApi<{ order_number: string; total_amount: number }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          shipping_address: {
            address_line: "Customer Delivery Address",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560038"
          },
          payment_method: "online"
        }),
      });

      setOrderComplete(res.order_number);
      await refreshCart();
    } catch (err: any) {
      alert("Order placement failed: " + err.message);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 border-b border-brand-100 flex items-center justify-between bg-brand-50/50">
            <div className="flex items-center gap-2 text-gray-900 font-bold font-serif text-lg">
              <ShoppingBag className="w-5 h-5 text-brand-500" />
              <span>Shopping Bag ({items.length})</span>
            </div>
            <button
              onClick={() => {
                setIsCartOpen(false);
                setOrderComplete(null);
              }}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {orderComplete ? (
              <div className="text-center py-12 space-y-4">
                <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto animate-bounce" />
                <h4 className="font-serif text-xl font-bold text-gray-900">Order Confirmed!</h4>
                <p className="text-xs text-gray-600">
                  Order ID: <span className="font-mono font-bold text-brand-600">{orderComplete}</span>
                </p>
                <p className="text-xs text-gray-500 max-w-xs mx-auto">
                  Thank you for shopping with ShopSense AI. A confirmation summary and delivery updates have been prepared.
                </p>
                <button
                  onClick={() => {
                    setOrderComplete(null);
                    setIsCartOpen(false);
                  }}
                  className="px-6 py-2.5 bg-brand-500 text-white rounded-full text-xs font-semibold hover:bg-brand-600 transition-colors"
                >
                  Continue Shopping
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-16 text-gray-400 space-y-3">
                <ShoppingBag className="w-12 h-12 mx-auto text-brand-200" />
                <p className="text-sm">Your shopping bag is empty.</p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Explore our trending outfits →
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 p-3 bg-brand-50/30 rounded-2xl border border-brand-100"
                >
                  <img
                    src={item.product_image || "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=300&q=80"}
                    alt={item.product_name}
                    className="w-16 h-20 object-cover rounded-xl shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0">
                    <h5 className="text-xs font-bold text-gray-900 truncate font-serif">
                      {item.product_name}
                    </h5>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {item.size ? `Size: ${item.size}` : ""} {item.color ? `| ${item.color}` : ""}
                    </div>
                      <div className="text-xs font-bold text-gray-900 mt-1">
                      ₹{item.unit_price.toLocaleString("en-IN")}
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex items-center border border-brand-100 rounded-full bg-white">
                        <button onClick={() => updateCartItem(item.id, item.quantity - 1)} disabled={item.quantity <= 1} className="p-1.5 disabled:opacity-30" title="Decrease quantity">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button onClick={() => updateCartItem(item.id, item.quantity + 1)} className="p-1.5" title="Increase quantity">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      {item.available_variants && Object.keys(item.available_variants).length > 0 && (
                        <select
                          value={item.variant_id || 0}
                          onChange={(e) => updateCartItem(item.id, item.quantity, Number(e.target.value))}
                          className="text-[11px] border border-brand-100 rounded-lg px-2 py-1 bg-white"
                          title="Choose size"
                        >
                          {Object.entries(item.available_variants).map(([size, variantId]) => (
                            <option key={variantId} value={variantId}>{size}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {cartError && (
            <div className="px-5 pb-2 text-xs font-semibold text-red-600">{cartError}</div>
          )}

          {/* Footer Checkout */}
          {!orderComplete && items.length > 0 && (
            <div className="p-5 border-t border-brand-100 bg-white space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-bold text-gray-900 font-sans text-base">
                  ₹{subtotal.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-emerald-600 font-medium">
                <span>Shipping</span>
                <span>FREE (Complimentary)</span>
              </div>
              <button
                onClick={handleCheckout}
                disabled={isCheckingOut}
                className="w-full py-3.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-bold uppercase tracking-wider hover:shadow-lg hover:shadow-brand-300 transition-all flex items-center justify-center gap-2"
              >
                <span>{isCheckingOut ? "Processing Order..." : "Proceed to Checkout"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
