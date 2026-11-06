"use client";

import React from "react";
import { ArrowRight } from "lucide-react";

interface CategoryPillsProps {
  activeCategory: string | null;
  onSelectCategory: (slug: string | null) => void;
}

const CATEGORIES = [
  {
    name: "Dresses",
    slug: "dresses",
    // Dress icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6l2 4-2 3 4 11H5l4-11-2-3 2-4z" />
        <path d="M12 3v7" />
      </svg>
    ),
  },
  {
    name: "Kurtas",
    slug: "kurtas",
    // Kurta icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 3h8l2 5-3 1v12H9V9L6 8l2-5z" />
        <path d="M12 3v6" />
      </svg>
    ),
  },
  {
    name: "Tops",
    slug: "tops",
    // T-shirt / Top icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 4l3-2h6l3 2 4 4-3 3-2-1v10H7V10L5 11 2 8l4-4z" />
      </svg>
    ),
  },
  {
    name: "Jeans",
    slug: "jeans",
    // Jeans icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3h12v4l-1 14h-4l-1-10-1 10H7L6 7V3z" />
      </svg>
    ),
  },
  {
    name: "Skirts",
    slug: "skirts",
    // Skirt icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 4h8l5 16H3L8 4z" />
        <path d="M10 4v16" />
        <path d="M14 4v16" />
      </svg>
    ),
  },
  {
    name: "Ethnic Wear",
    slug: "ethnic-wear",
    // Diamond / Lehenga icon SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="6 3 18 3 22 9 12 22 2 9" />
        <line x1="2" y1="9" x2="22" y2="9" />
      </svg>
    ),
  },
  {
    name: "Shoes",
    slug: "shoes",
    // High heel shoe SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 18h18l-3-6-5 1-4 5H3z" />
        <path d="M19 18v3" />
      </svg>
    ),
  },
  {
    name: "Handbags",
    slug: "handbags",
    // Handbag SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h14l1 13H4L5 8z" />
        <path d="M9 8V5a3 3 0 0 1 6 0v3" />
      </svg>
    ),
  },
  {
    name: "Accessories",
    slug: "accessories",
    // Glasses / Specs SVG
    svg: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="6" cy="14" r="4" />
        <circle cx="18" cy="14" r="4" />
        <line x1="10" y1="14" x2="14" y2="14" />
        <path d="M6 10l2-6M18 10l-2-6" />
      </svg>
    ),
  },
];

export const CategoryPills: React.FC<CategoryPillsProps> = ({ activeCategory, onSelectCategory }) => {
  return (
    <div className="mb-8 overflow-x-auto pb-2 scrollbar-none">
      <div className="flex items-center gap-3.5 min-w-max">
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.slug;
          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(isActive ? null : cat.slug)}
              className="flex flex-col items-center gap-1.5 group transition-transform duration-200 hover:-translate-y-0.5"
            >
              {/* Rounded soft pink icon box matching reference */}
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${
                  isActive
                    ? "bg-[#e8437f] text-white shadow-sm ring-2 ring-[#e8437f]"
                    : "bg-white text-[#e8437f] border border-[#fbdbe4] group-hover:border-[#e8437f] group-hover:bg-[#fff0f4] shadow-2xs"
                }`}
              >
                {cat.svg}
              </div>
              
              <span className={`text-[11px] font-medium transition-colors ${
                isActive ? "text-[#e8437f] font-bold" : "text-gray-700 group-hover:text-[#e8437f]"
              }`}>
                {cat.name}
              </span>
            </button>
          );
        })}

        {/* View All Button matching reference */}
        <button
          onClick={() => onSelectCategory(null)}
          className="flex flex-col items-center justify-center gap-1 w-16 h-14 rounded-2xl bg-white border border-[#fbdbe4] text-[#e8437f] hover:bg-[#fff0f4] transition-all self-start shadow-2xs"
        >
          <span className="text-[11px] font-bold flex items-center gap-0.5">
            View All
          </span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
