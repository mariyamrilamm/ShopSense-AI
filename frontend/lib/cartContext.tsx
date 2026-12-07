"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { fetchApi } from "./api";

export interface CartItem {
  id: number;
  product_id: number;
  variant_id?: number;
  quantity: number;
  unit_price: number;
  total_price: number;
  product_name: string;
  product_image?: string;
  size?: string;
  color?: string;
}

interface CartContextType {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  isLoading: boolean;
  isCartOpen: boolean;
  wishlistIds: number[];
  setIsCartOpen: (open: boolean) => void;
  addToCart: (productId: number, variantId?: number, quantity?: number) => Promise<void>;
  removeFromCart: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => void;
  isWishlisted: (productId: number) => boolean;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType>({
  items: [],
  totalItems: 0,
  subtotal: 0,
  isLoading: false,
  isCartOpen: false,
  wishlistIds: [],
  setIsCartOpen: () => {},
  addToCart: async () => {},
  removeFromCart: async () => {},
  toggleWishlist: () => {},
  isWishlisted: () => false,
  refreshCart: async () => {},
});

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [subtotal, setSubtotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);

  const refreshCart = async () => {
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>("/cart");
      setItems(res.items || []);
      setTotalItems(res.total_items || 0);
      setSubtotal(res.subtotal || 0);
    } catch (err) {
      console.error("Cart fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshCart();
    // Load wishlist from localStorage
    const savedWish = localStorage.getItem("shopsense_wishlist");
    if (savedWish) {
      try {
        setWishlistIds(JSON.parse(savedWish));
      } catch {}
    }
  }, []);

  const addToCart = async (productId: number, variantId?: number, quantity: number = 1) => {
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>("/cart/items", {
        method: "POST",
        body: JSON.stringify({ product_id: productId, variant_id: variantId, quantity }),
      });
      setItems(res.items || []);
      setTotalItems(res.total_items || 0);
      setSubtotal(res.subtotal || 0);
      setIsCartOpen(true);
    } catch (err) {
      console.error("Error adding to cart:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const removeFromCart = async (itemId: number) => {
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>(`/cart/items/${itemId}`, {
        method: "DELETE",
      });
      setItems(res.items || []);
      setTotalItems(res.total_items || 0);
      setSubtotal(res.subtotal || 0);
    } catch (err) {
      console.error("Error removing from cart:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleWishlist = (productId: number) => {
    setWishlistIds((prev) => {
      let updated: number[];
      if (prev.includes(productId)) {
        updated = prev.filter((id) => id !== productId);
      } else {
        updated = [...prev, productId];
      }
      localStorage.setItem("shopsense_wishlist", JSON.stringify(updated));
      return updated;
    });
  };

  const isWishlisted = (productId: number) => wishlistIds.includes(productId);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        subtotal,
        isLoading,
        isCartOpen,
        wishlistIds,
        setIsCartOpen,
        addToCart,
        removeFromCart,
        toggleWishlist,
        isWishlisted,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
