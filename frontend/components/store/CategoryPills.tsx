"use client";

import React from "react";

interface CategoryPillsProps {
  activeCategory: string | null;
  onSelectCategory: (slug: string | null) => void;
}

const CATEGORIES = [
  { name: "All Fashion", slug: null, icon: "✨" },
  { name: "Dresses", slug: "dresses", icon: "👗" },
  { name: "Kurtas", slug: "kurtas", icon: "👘" },
  { name: "Ethnic Wear", slug: "ethnic-wear", icon: "🥻" },
  { name: "Tops", slug: "tops", icon: "👚" },
  { name: "Jeans", slug: "jeans", icon: "👖" },
  { name: "Skirts", slug: "skirts", icon: "🌸" },
  { name: "Shoes", slug: "shoes", icon: "👠" },
  { name: "Handbags", slug: "handbags", icon: "👜" },
  { name: "Accessories", slug: "accessories", icon: "💍" },
];

export const CategoryPills: React.FC<CategoryPillsProps> = ({ activeCategory, onSelectCategory }) => {
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="font-serif text-xl font-bold text-gray-900">Explore Collections</h3>
        <span className="text-xs text-brand-600 font-medium">9 Fashion Categories</span>
      </div>

      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.slug;
          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(cat.slug)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-2 border ${
                isActive
                  ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white border-brand-500 shadow-md shadow-brand-200"
                  : "bg-white text-gray-700 border-brand-100 hover:border-brand-300 hover:bg-brand-50/50 shadow-sm"
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
