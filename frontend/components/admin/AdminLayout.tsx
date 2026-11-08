"use client";

import React from "react";
import Link from "next/navigation";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, ShoppingBag, Boxes, TrendingUp, 
  DollarSign, Bot, Calendar, ArrowLeft, Shield, Sparkles, MessageSquare 
} from "lucide-react";
import { useAuth } from "@/lib/authContext";

interface AdminLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { name: "Overview Analytics", href: "/admin", icon: LayoutDashboard },
  { name: "Customer Chats", href: "/admin/chats", icon: MessageSquare },
  { name: "Product Management", href: "/admin/products", icon: ShoppingBag },
  { name: "Live Inventory", href: "/admin/inventory", icon: Boxes },
  { name: "Demand Intelligence", href: "/admin/demand", icon: TrendingUp },
  { name: "Dynamic Pricing", href: "/admin/pricing", icon: DollarSign },
  { name: "AI Buyer Advisor", href: "/admin/buyer-advisor", icon: Bot },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const { user, isAdmin, isLoading } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 selection:bg-brand-200">
      {/* Top Admin Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-6 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-sm">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <div className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
              <span>ShopSense AI</span>
              <span className="text-[10px] font-sans bg-brand-50 text-brand-700 border border-brand-200 px-2 py-0.5 rounded-full font-bold">
                RETAIL INTELLIGENCE
              </span>
            </div>
            <div className="text-[10px] text-slate-500">
              Admin Control & Analytics Dashboard
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="/"
            className="flex items-center gap-1.5 text-xs text-brand-600 hover:text-brand-700 font-semibold px-3 py-1.5 rounded-full bg-brand-50 border border-brand-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Customer Storefront</span>
          </a>

          <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
            <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs">
              A
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold text-slate-800">
                {user ? user.full_name : "Retail Manager"}
              </div>
              <div className="text-[10px] text-slate-400">admin@shopsense.ai</div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container with Sidebar */}
      <div className="flex-1 flex max-w-[1720px] w-full mx-auto">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 p-4 space-y-1.5 shrink-0 hidden md:block">
          <div className="px-3 py-2 text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Retail Operations
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <a
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-md shadow-brand-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{item.name}</span>
              </a>
            );
          })}

          <div className="pt-6 px-3">
            <div className="p-3.5 rounded-2xl bg-brand-50/60 border border-brand-100 text-left space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-700">
                <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                <span>AI Retail Agent Status</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Active models: Demand Engine, Buyer Advisor, Restock Optimization.
              </p>
              <div className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Neural Pipeline Online</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-6 sm:p-8 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
};
