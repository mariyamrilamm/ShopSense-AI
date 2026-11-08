"use client";

import React from "react";
import { Filter, X, RotateCcw } from "lucide-react";

export interface FilterState {
  category: string | null;
  minPrice: number;
  maxPrice: number;
  color: string | null;
  size: string | null;
  occasion: string | null;
  inStockOnly: boolean;
  sortBy: string;
}

interface ProductFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onReset: () => void;
  totalResults: number;
}

const COLORS = [
  "Baby Pink", "Blush Pink", "Rose Gold", "Ivory", "Cream", "Dusty Rose", "Rani Pink"
];

const SIZES = ["XS", "S", "M", "L", "XL", "Free Size"];

const OCCASIONS = [
  "Birthday", "Wedding", "Festival", "Party", "Casual", "College", "Restaurant"
];

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  filters,
  onChange,
  onReset,
  totalResults,
}) => {
  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({ ...filters, sortBy: e.target.value });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...filters, maxPrice: Number(e.target.value) });
  };

  const toggleColor = (col: string) => {
    onChange({ ...filters, color: filters.color === col ? null : col });
  };

  const toggleSize = (sz: string) => {
    onChange({ ...filters, size: filters.size === sz ? null : sz });
  };

  const toggleOccasion = (occ: string) => {
    onChange({ ...filters, occasion: filters.occasion === occ ? null : occ });
  };

  const hasActiveFilters =
    filters.color !== null ||
    filters.size !== null ||
    filters.occasion !== null ||
    filters.maxPrice < 6000 ||
    filters.inStockOnly;

  return (
    <div className="bg-white rounded-3xl p-5 border border-brand-100 shadow-soft mb-8">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-brand-100/60">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Filter className="w-4 h-4 text-brand-500" />
          <span>Filters & Refinements</span>
          <span className="text-xs font-normal text-gray-500">
            ({totalResults} items available)
          </span>
        </div>

        <div className="flex items-center gap-4">
          {hasActiveFilters && (
            <button
              onClick={onReset}
              className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}

          {/* Sort By dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-medium">Sort by:</span>
            <select
              value={filters.sortBy}
              onChange={handleSortChange}
              className="text-xs font-semibold bg-brand-50 text-gray-800 border border-brand-200 rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-400"
            >
              <option value="trending">🔥 Trending Now</option>
              <option value="popular">Popularity & Rating</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Customer Rating</option>
              <option value="newest">New Arrivals</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4">
        {/* Price Range */}
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-gray-800 mb-2">
            <span>Max Budget</span>
            <span className="text-brand-600 font-bold">₹{filters.maxPrice.toLocaleString("en-IN")}</span>
          </div>
          <input
            type="range"
            min="800"
            max="6000"
            step="100"
            value={filters.maxPrice}
            onChange={handlePriceChange}
            className="w-full accent-brand-500 h-1.5 bg-gray-200 rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-gray-400 mt-1">
            <span>₹800</span>
            <span>₹6,000</span>
          </div>
        </div>

        {/* Occasion */}
        <div>
          <div className="text-xs font-semibold text-gray-800 mb-2">Occasion</div>
          <div className="flex flex-wrap gap-1.5">
            {OCCASIONS.map((occ) => {
              const isSelected = filters.occasion === occ;
              return (
                <button
                  key={occ}
                  onClick={() => toggleOccasion(occ)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                    isSelected
                      ? "bg-brand-500 text-white border-brand-500 shadow-sm"
                      : "bg-white text-gray-600 border-gray-200 hover:border-brand-300"
                  }`}
                >
                  {occ}
                </button>
              );
            })}
          </div>
        </div>

        {/* Colour */}
        <div>
          <div className="text-xs font-semibold text-gray-800 mb-2">Colour Palette</div>
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map((col) => {
              const isSelected = filters.color === col;
              return (
                <button
                  key={col}
                  onClick={() => toggleColor(col)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                    isSelected
                      ? "bg-brand-500 text-white border-brand-500 shadow-sm"
                      : "bg-white text-gray-600 border-gray-200 hover:border-brand-300"
                  }`}
                >
                  {col}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sizes & Availability */}
        <div>
          <div className="text-xs font-semibold text-gray-800 mb-2">Sizes & In-Stock</div>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {SIZES.map((sz) => {
              const isSelected = filters.size === sz;
              return (
                <button
                  key={sz}
                  onClick={() => toggleSize(sz)}
                  className={`text-[11px] px-2 py-0.5 rounded border transition-all ${
                    isSelected
                      ? "bg-brand-500 text-white border-brand-500"
                      : "bg-white text-gray-600 border-gray-200 hover:border-brand-300"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-700">
            <input
              type="checkbox"
              checked={filters.inStockOnly}
              onChange={(e) => onChange({ ...filters, inStockOnly: e.target.checked })}
              className="accent-brand-500 w-3.5 h-3.5 rounded"
            />
            <span>Show In-Stock items only</span>
          </label>
        </div>
      </div>
    </div>
  );
};
