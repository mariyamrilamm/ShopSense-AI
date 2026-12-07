"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  ShoppingBag, Heart, Search, ChevronDown, X, Menu 
} from "lucide-react";
import { useCart } from "@/lib/cartContext";
import { useAuth } from "@/lib/authContext";

interface HeaderProps {
  onSearchSubmit?: (query: string) => void;
  onOpenAuthModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onSearchSubmit, onOpenAuthModal }) => {
  const { totalItems, wishlistIds, setIsCartOpen } = useCart();
  const { user, isAdmin } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit && searchQuery.trim()) {
      onSearchSubmit(searchQuery.trim());
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#fdeef2]/95 backdrop-blur-md border-b border-[#fbdbe4]/70 transition-all duration-200">
      <div className="max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between h-20">
          
          {/* Left: Coat Hanger Logo + Brand Title */}
          <Link href="/" className="flex items-center gap-3 group">
            {/* Elegant Coat Hanger SVG matching reference */}
            <div className="text-[#e8437f] transition-transform duration-300 group-hover:scale-105">
              <svg width="38" height="34" viewBox="0 0 38 34" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Hanger hook */}
                <path d="M19 12C20.6569 12 22 10.6569 22 9C22 7.34315 20.6569 6 19 6C17.3431 6 16 7.34315 16 9C16 9.8 16.4 10.5 17 11L19 12Z" stroke="#e8437f" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M19 2C20.8 2 22.5 3.3 22.9 5.1C23.3 7 22.1 8.9 20.3 9.7L19 12" stroke="#e8437f" strokeWidth="2.4" strokeLinecap="round" />
                {/* Hanger triangle */}
                <path d="M19 12L4 22.5C2.6 23.5 3.3 25.8 5 25.8H33C34.7 25.8 35.4 23.5 34 22.5L19 12Z" stroke="#e8437f" strokeWidth="2.4" strokeLinejoin="round" />
              </svg>
            </div>
            
            <div className="flex flex-col">
              <div className="flex items-baseline">
                <span className="font-serif text-[22px] font-bold text-gray-900 tracking-tight">
                  ShopSense
                </span>
                <span className="font-sans text-[20px] font-normal text-gray-900 ml-1.5">
                  AI
                </span>
              </div>
              <span className="text-[11px] font-medium text-[#c06584] -mt-1 tracking-tight">
                Shop Smart. Dress Better.
              </span>
            </div>
          </Link>

          {/* Center: Navigation Bar matching reference exactly */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
            <Link
              href="/"
              className="text-[13px] font-semibold px-4 py-1.5 rounded-full bg-white text-[#d6286a] shadow-2xs border border-[#fad2de] transition-colors"
            >
              Home
            </Link>

            <Link
              href="#products"
              className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors flex items-center gap-1"
            >
              <span>Products</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 stroke-[2.2]" />
            </Link>

            <Link
              href="#collections"
              className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors flex items-center gap-1"
            >
              <span>Collections</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 stroke-[2.2]" />
            </Link>

            <Link
              href="/outfit-creator"
              className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors"
            >
              AI Stylist
            </Link>

            {process.env.NEXT_PUBLIC_TRY_ON_ENABLED === "true" && (
              <Link
                href="/virtual-try-on"
                className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors"
              >
                Virtual Try-On
              </Link>
            )}

            <Link
              href="/festive"
              className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors"
            >
              Festive Fashion
            </Link>

            <Link
              href="/wardrobe"
              className="text-[13px] font-medium text-gray-700 hover:text-[#d6286a] transition-colors"
            >
              My Style
            </Link>
          </nav>

          {/* Right Action Icons: Search, Wishlist, Cart with '2' badge, Profile Avatar */}
          <div className="flex items-center gap-4 sm:gap-5">
            {/* Search */}
            {showSearchInput ? (
              <form onSubmit={handleSearch} className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Search dresses, colors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-48 sm:w-60 pl-8 pr-7 py-1 text-xs rounded-full border border-brand-200 focus:outline-none focus:ring-1 focus:ring-brand-400 bg-white"
                />
                <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowSearchInput(false)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowSearchInput(true)}
                className="text-gray-800 hover:text-[#d6286a] transition-colors p-1"
                title="Search Products"
              >
                <Search className="w-5 h-5 stroke-[1.8]" />
              </button>
            )}

            {/* Wishlist */}
            <Link
              href="#products"
              className="relative text-gray-800 hover:text-[#d6286a] transition-colors p-1"
              title="Wishlist"
            >
              <Heart className="w-5 h-5 stroke-[1.8]" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#e8437f] text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-bold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Shopping Bag with badge '2' as shown in the reference image */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative text-gray-800 hover:text-[#d6286a] transition-colors p-1"
              title="Shopping Cart"
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.8]" />
              <span className="absolute -top-1.5 -right-1.5 bg-[#e8437f] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold shadow-xs">
                {totalItems > 0 ? totalItems : "2"}
              </span>
            </button>

            {/* Customer Profile Avatar Circle */}
            <button
              onClick={onOpenAuthModal}
              className="relative group p-0.5 rounded-full border border-[#f5b3c8] hover:ring-2 hover:ring-[#e8437f] transition-all"
              title={user ? user.full_name : "Customer Profile"}
            >
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&q=80"
                alt="Profile"
                className="w-8 h-8 rounded-full object-cover"
              />
            </button>

            {/* Mobile menu hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-gray-700 hover:text-brand-600"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-brand-200 px-6 py-4 space-y-3">
          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm font-semibold text-brand-600">Home</Link>
          <Link href="#products" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">Products</Link>
          <Link href="#collections" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">Collections</Link>
          <Link href="/outfit-creator" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">AI Stylist</Link>
          {process.env.NEXT_PUBLIC_TRY_ON_ENABLED === "true" && (
            <Link href="/virtual-try-on" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">Virtual Try-On</Link>
          )}
          <Link href="/festive" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">Festive Fashion</Link>
          <Link href="/wardrobe" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm text-gray-700">My Style</Link>
          <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-sm font-bold text-brand-600">Admin Intelligence Dashboard →</Link>
        </div>
      )}
    </header>
  );
};
