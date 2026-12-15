"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { fetchApi, getAuthToken, getCustomerToken } from "./api";
import { useAuth } from "./authContext";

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
  available_variants?: Record<string, number>;
}

export interface WishlistItem {
  product_id: number;
  product_name: string;
  product_image?: string;
  price: number;
  in_stock: boolean;
  created_at: string;
}

interface CartContextType {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  isLoading: boolean;
  isCartOpen: boolean;
  isWishlistOpen: boolean;
  wishlistIds: number[];
  wishlistItems: WishlistItem[];
  cartError: string;
  setIsCartOpen: (open: boolean) => void;
  setIsWishlistOpen: (open: boolean) => void;
  addToCart: (productId: number, variantId?: number, quantity?: number) => Promise<void>;
  updateCartItem: (itemId: number, quantity?: number, variantId?: number) => Promise<void>;
  removeFromCart: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  removeFromWishlist: (productId: number) => Promise<void>;
  moveWishlistToCart: (productId: number) => Promise<void>;
  isWishlisted: (productId: number) => boolean;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const CartContext = createContext<CartContextType>({
  items: [], totalItems: 0, subtotal: 0, isLoading: false,
  isCartOpen: false, isWishlistOpen: false, wishlistIds: [], wishlistItems: [], cartError: "",
  setIsCartOpen: () => {}, setIsWishlistOpen: () => {},
  addToCart: async () => {}, updateCartItem: async () => {}, removeFromCart: async () => {},
  toggleWishlist: async () => {}, removeFromWishlist: async () => {}, moveWishlistToCart: async () => {},
  isWishlisted: () => false, refreshCart: async () => {}, refreshWishlist: async () => {},
});

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [subtotal, setSubtotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [cartError, setCartError] = useState("");

  const applyCart = (res: { total_items: number; subtotal: number; items: CartItem[] }) => {
    setItems(res.items || []);
    setTotalItems(res.total_items || 0);
    setSubtotal(res.subtotal || 0);
    if (typeof window !== "undefined") {
      localStorage.setItem("shopsense_guest_cart", JSON.stringify(res.items || []));
    }
  };

  const refreshCart = async () => {
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>("/cart");
      applyCart(res);
    } catch (err) {
      console.error("Cart fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshWishlist = async () => {
    try {
      const signedIn = Boolean(getAuthToken() || getCustomerToken());
      if (!signedIn) {
        const res = await fetchApi<{ items: WishlistItem[] }>("/wishlist");
        setWishlistItems(res.items || []);
        const ids = (res.items || []).map((item) => item.product_id);
        setWishlistIds(ids);
        localStorage.setItem("shopsense_wishlist", JSON.stringify(ids));
        return;
      }
      const res = await fetchApi<{ items: WishlistItem[] }>("/wishlist");
      setWishlistItems(res.items || []);
      const ids = (res.items || []).map((item) => item.product_id);
      setWishlistIds(ids);
      localStorage.setItem("shopsense_wishlist", JSON.stringify(ids));
    } catch (err) {
      console.error("Wishlist fetch error:", err);
    }
  };

  useEffect(() => {
    refreshCart();
    refreshWishlist();
  }, []);

  useEffect(() => {
    const signedIn = Boolean(getAuthToken() || getCustomerToken());
    if (!signedIn) return;

    const mergeAndRefresh = async () => {
      try {
        const guestWishlist = JSON.parse(localStorage.getItem("shopsense_wishlist") || "[]") as number[];
        if (guestWishlist.length) {
          await fetchApi("/wishlist/merge", { method: "POST", body: JSON.stringify({ product_ids: guestWishlist }) });
        }
        const guestCart = JSON.parse(localStorage.getItem("shopsense_guest_cart") || "[]") as CartItem[];
        if (guestCart.length) {
          await fetchApi("/cart/merge", {
            method: "POST",
            body: JSON.stringify({ items: guestCart.map((item) => ({ product_id: item.product_id, variant_id: item.variant_id, quantity: item.quantity })) }),
          });
        }
        await refreshCart();
        await refreshWishlist();
        localStorage.removeItem("shopsense_guest_cart");
      } catch (err) {
        console.error("Account merge error:", err);
      }
    };
    mergeAndRefresh();
  }, [user]);

  const addToCart = async (productId: number, variantId?: number, quantity = 1) => {
    setCartError("");
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>("/cart/items", {
        method: "POST",
        body: JSON.stringify({ product_id: productId, variant_id: variantId, quantity }),
      });
      applyCart(res);
      setIsCartOpen(true);
    } catch (err: any) {
      const message = err?.message || "This item could not be added to the cart.";
      setCartError(message);
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const updateCartItem = async (itemId: number, quantity?: number, variantId?: number) => {
    setCartError("");
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>(`/cart/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity, variant_id: variantId }),
      });
      applyCart(res);
    } catch (err: any) {
      setCartError(err?.message || "Cart item could not be updated.");
    } finally {
      setIsLoading(false);
    }
  };

  const removeFromCart = async (itemId: number) => {
    try {
      setIsLoading(true);
      const res = await fetchApi<{ total_items: number; subtotal: number; items: CartItem[] }>(`/cart/items/${itemId}`, { method: "DELETE" });
      applyCart(res);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleWishlist = async (productId: number) => {
    const signedIn = Boolean(getAuthToken() || getCustomerToken());
    if (signedIn) {
      if (wishlistIds.includes(productId)) {
        await removeFromWishlist(productId);
      } else {
        const res = await fetchApi<{ items: WishlistItem[] }>(`/wishlist/items/${productId}`, { method: "POST" });
        setWishlistItems(res.items || []);
        setWishlistIds((res.items || []).map((item) => item.product_id));
      }
    } else {
      if (wishlistIds.includes(productId)) {
        await removeFromWishlist(productId);
      } else {
        const res = await fetchApi<{ items: WishlistItem[] }>(`/wishlist/items/${productId}`, { method: "POST" });
        setWishlistItems(res.items || []);
        setWishlistIds((res.items || []).map((item) => item.product_id));
      }
    }
  };

  const removeFromWishlist = async (productId: number) => {
    const res = await fetchApi<{ items: WishlistItem[] }>(`/wishlist/items/${productId}`, { method: "DELETE" });
    setWishlistItems(res.items || []);
    setWishlistIds((res.items || []).map((item) => item.product_id));
  };

  const moveWishlistToCart = async (productId: number) => {
    await addToCart(productId);
    await removeFromWishlist(productId);
  };

  const isWishlisted = (productId: number) => wishlistIds.includes(productId);

  return (
    <CartContext.Provider value={{ items, totalItems, subtotal, isLoading, isCartOpen, isWishlistOpen, wishlistIds, wishlistItems, cartError, setIsCartOpen, setIsWishlistOpen, addToCart, updateCartItem, removeFromCart, toggleWishlist, removeFromWishlist, moveWishlistToCart, isWishlisted, refreshCart, refreshWishlist }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
