import React from "react";
import Link from "next/link";
import { Sparkles, Heart, Shield, RefreshCw, Truck, Lock } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="bg-cream-100 border-t border-brand-200/60 pt-16 pb-12 text-gray-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Value Propositions */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-12 border-b border-brand-200/50">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-600 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">AI Fashion Stylist</h4>
              <p className="text-xs text-gray-500">Personalized outfit matchmaking</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-600 shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">Virtual Try-On</h4>
              <p className="text-xs text-gray-500">AI-powered drape & fit visualization</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-600 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">Express Delivery</h4>
              <p className="text-xs text-gray-500">Complimentary shipping across India</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-100 flex items-center justify-center text-brand-600 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">Privacy & Consent</h4>
              <p className="text-xs text-gray-500">Full control over personal data</p>
            </div>
          </div>
        </div>

        {/* Main Footer Links */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 py-12">
          {/* Brand Info */}
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-brand-500 flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-serif text-2xl font-bold text-gray-900">
                ShopSense<span className="text-brand-500 font-sans text-lg ml-0.5">AI</span>
              </span>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed mb-4 max-w-sm">
              ShopSense AI redefines fashion shopping with personalized AI recommendations, real-time styling advice, and interactive virtual try-on, powered by retail demand intelligence.
            </p>
            <div className="text-xs text-brand-600 font-medium">
              Designed with baby pink, blush tones, and premium elegance.
            </div>
          </div>

          {/* Categories */}
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-900 mb-4">Categories</h5>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Dresses</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Kurtas & Ethnic</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Tops & Blouses</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Tailored Jeans</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Shoes & Bags</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Accessories</Link></li>
            </ul>
          </div>

          {/* AI Features */}
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-900 mb-4">AI Features</h5>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/outfit-creator" className="hover:text-brand-600 transition-colors">AI Outfit Creator</Link></li>
              {process.env.NEXT_PUBLIC_TRY_ON_ENABLED === "true" && (
                <li><Link href="/virtual-try-on" className="hover:text-brand-600 transition-colors">Virtual Try-On Studio</Link></li>
              )}
              <li><Link href="/festive" className="hover:text-brand-600 transition-colors">Festival Fashion Engine</Link></li>
              <li><Link href="/wardrobe" className="hover:text-brand-600 transition-colors">Style DNA & Wardrobe</Link></li>
              <li><Link href="#products" className="hover:text-brand-600 transition-colors">Personalized Picks</Link></li>
            </ul>
          </div>

          {/* Retail Admin */}
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-gray-900 mb-4">Enterprise</h5>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/admin" className="font-semibold text-brand-600 hover:text-brand-700 transition-colors flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Retail Dashboard</Link></li>
              <li><Link href="/admin/products" className="hover:text-brand-600 transition-colors">Product Management</Link></li>
              <li><Link href="/admin/demand" className="hover:text-brand-600 transition-colors">Demand Prediction</Link></li>
              <li><Link href="/admin/pricing" className="hover:text-brand-600 transition-colors">Pricing Intelligence</Link></li>
              <li><Link href="/admin/buyer-advisor" className="hover:text-brand-600 transition-colors">AI Buyer Advisor</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar  */}
        <div className="pt-8 border-t border-brand-200/50 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-4">
          <div>
            © {new Date().getFullYear()} ShopSense AI Technologies Inc. All rights reserved.
          </div>
          <div className="flex items-center gap-6">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Consent Settings</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
