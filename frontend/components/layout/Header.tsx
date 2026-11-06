"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  Sparkles, ShoppingBag, Heart, User as UserIcon, Search, 
  Menu, X, Wand2, Shield, LogOut 
} from "lucide-react";
import { useCart } from "@/lib/cartContext";
import { useAuth } from "@/lib/authContext";

interface HeaderProps {
  onSearchSubmit?: (query: string) => void;
  onOpenAuthModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onSearchSubmit, onOpenAuthModal }) => {
  const { totalItems, wishlistIds, setIsCartOpen } = useCart();
  const { user, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchInput, setShowSearchInput] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit && searchQuery.trim()) {
      onSearchSubmit(searchQuery.trim());
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-brand-100 shadow-sm transition-all duration-300">
      {/* Top Banner Announcement */}
      <div className="bg-gradient-to-r from-brand-500 via-brand-600 to-pink-500 text-white text-xs py-1.5 px-4 text-center font-medium tracking-wide flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-brand-200 animate-pulse" />
        <span>Festive Couture & AI Stylist Experience: Free Styling Consultation with ShopSense AI</span>
        <span className="hidden sm:inline bg-white/20 text-white px-2 py-0.5 rounded-full text-[10px] ml-2 font-semibold">NEW</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-500 to-brand-300 flex items-center justify-center shadow-md shadow-brand-200/50 group-hover:scale-105 transition-transform duration-300">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-serif text-2xl font-bold tracking-tight text-gray-900 group-hover:text-brand-600 transition-colors">
                ShopSense<span className="text-brand-500 font-sans font-light ml-1 text-xl">AI</span>
              </span>
              <span className="text-[10px] uppercase tracking-widest text-brand-400 font-medium -mt-1">
                Luxury Fashion Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7">
            <Link href="/" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors">
              Home
            </Link>
            <Link href="#products" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors">
              Products
            </Link>
            <Link href="#collections" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors">
              Collections
            </Link>
            <Link href="/outfit-creator" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-500" />
              AI Stylist
            </Link>
            <Link href="/virtual-try-on" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-brand-500" />
              Virtual Try-On
            </Link>
            <Link href="/festive" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors">
              Festive Fashion
            </Link>
            <Link href="/wardrobe" className="text-sm font-medium text-gray-700 hover:text-brand-600 transition-colors">
              My Style
            </Link>
          </nav>

          {/* Action Icons */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Search Bar / Button */}
            {showSearchInput ? (
              <form onSubmit={handleSearch} className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Search dresses, colours, occasion..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="w-48 sm:w-64 pl-9 pr-8 py-1.5 text-sm rounded-full border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-400 bg-brand-50/50"
                />
                <Search className="w-4 h-4 text-brand-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowSearchInput(false)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => setShowSearchInput(true)}
                className="p-2 text-gray-700 hover:text-brand-600 hover:bg-brand-50 rounded-full transition-colors"
                title="Search Products"
              >
                <Search className="w-5 h-5" />
              </button>
            )}

            {/* Wishlist */}
            <Link
              href="#products"
              className="relative p-2 text-gray-700 hover:text-brand-600 hover:bg-brand-50 rounded-full transition-colors"
              title="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 bg-brand-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Cart Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 text-gray-700 hover:text-brand-600 hover:bg-brand-50 rounded-full transition-colors"
              title="Shopping Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute top-1 right-1 bg-brand-600 text-white text-[10px] w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold animate-pulse">
                  {totalItems}
                </span>
              )}
            </button>

            {/* User Profile / Admin Link */}
            {user ? (
              <div className="flex items-center gap-2">
                {isAdmin ? (
                  <Link
                    href="/admin"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-full text-xs font-semibold hover:bg-brand-100 transition-colors shadow-sm"
                  >
                    <Shield className="w-3.5 h-3.5 text-brand-600" />
                    <span>Admin</span>
                  </Link>
                ) : (
                  <Link
                    href="/wardrobe"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-full text-xs font-medium hover:bg-brand-100 transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-brand-600" />
                    <span className="max-w-[80px] truncate">{user.full_name}</span>
                  </Link>
                )}
                <button
                  onClick={logout}
                  title="Sign Out"
                  className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-semibold hover:shadow-md hover:shadow-brand-300 transition-all"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-gray-700 hover:text-brand-600 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-brand-100 px-6 py-5 space-y-3 shadow-lg">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600"
          >
            Home
          </Link>
          <Link
            href="#products"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600"
          >
            Products
          </Link>
          <Link
            href="/outfit-creator"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-brand-500" />
            AI Stylist
          </Link>
          <Link
            href="/virtual-try-on"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600 flex items-center gap-2"
          >
            <Wand2 className="w-4 h-4 text-brand-500" />
            Virtual Try-On
          </Link>
          <Link
            href="/festive"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600"
          >
            Festive Fashion
          </Link>
          <Link
            href="/wardrobe"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-gray-800 hover:text-brand-600"
          >
            My Style & Wardrobe
          </Link>
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-brand-600 font-semibold"
          >
            Retail Admin Dashboard →
          </Link>
        </div>
      )}
    </header>
  );
};
