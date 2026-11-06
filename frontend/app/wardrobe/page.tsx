"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { 
  Sparkles, Plus, Trash2, ShieldCheck, Heart, 
  Tag, Palette, AlertCircle, Check 
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useAuth } from "@/lib/authContext";

interface WardrobeItem {
  id: number;
  item_name: string;
  category: string;
  color?: string;
  image_url?: string;
  tags: string[];
  notes?: string;
}

export default function WardrobePage() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<any | null>(null);
  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingPref, setIsSavingPref] = useState(false);
  const [prefSuccess, setPrefSuccess] = useState(false);

  // New item form
  const [newItemName, setNewItemName] = useState("");
  const [newItemCat, setNewItemCat] = useState("Tops");
  const [newItemColor, setNewItemColor] = useState("");
  const [newItemImg, setNewItemImg] = useState("");
  const [isAddingItem, setIsAddingItem] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const prefData = await fetchApi<any>("/customer/preferences").catch(() => null);
      if (prefData) setPreferences(prefData);

      const items = await fetchApi<WardrobeItem[]>("/customer/wardrobe").catch(() => []);
      setWardrobeItems(items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingPref(true);
    try {
      const res = await fetchApi<any>("/customer/preferences", {
        method: "POST",
        body: JSON.stringify(preferences),
      });
      setPreferences(res);
      setPrefSuccess(true);
      setTimeout(() => setPrefSuccess(false), 2000);
    } catch (err) {
      alert("Failed to save preferences");
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleDeletePreferences = async () => {
    if (!confirm("Are you sure you want to permanently delete your saved Style DNA preferences?")) return;
    try {
      await fetchApi("/customer/preferences", { method: "DELETE" });
      setPreferences(null);
      alert("Style DNA preferences deleted.");
    } catch (err) {
      alert("Error deleting preferences.");
    }
  };

  const handleAddWardrobeItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName) return;

    try {
      const created = await fetchApi<WardrobeItem>("/customer/wardrobe", {
        method: "POST",
        body: JSON.stringify({
          item_name: newItemName,
          category: newItemCat,
          color: newItemColor,
          image_url: newItemImg || "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=400&q=80",
          tags: ["Personal Wardrobe"],
        }),
      });

      setWardrobeItems([created, ...wardrobeItems]);
      setNewItemName("");
      setNewItemColor("");
      setNewItemImg("");
      setIsAddingItem(false);
    } catch (err) {
      alert("Error adding wardrobe piece");
    }
  };

  const handleDeleteWardrobeItem = async (id: number) => {
    try {
      await fetchApi(`/customer/wardrobe/${id}`, { method: "DELETE" });
      setWardrobeItems(wardrobeItems.filter((i) => i.id !== id));
    } catch (err) {
      alert("Error deleting item");
    }
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col font-sans">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span>Personalization & Digital Wardrobe</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900">
            My Style DNA & Wardrobe
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Manage your personal Style DNA preferences for customized AI recommendations, and catalog your wardrobe to discover fresh outfit pairings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Style DNA Preferences */}
          <div className="lg:col-span-5 bg-white p-6 sm:p-8 rounded-3xl border border-brand-100 shadow-soft space-y-6">
            <div className="flex items-center justify-between border-b border-brand-100 pb-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-gray-900">Style DNA</h3>
                <p className="text-xs text-gray-500">Your AI styling profile</p>
              </div>
              {preferences && (
                <button
                  onClick={handleDeletePreferences}
                  className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center gap-1"
                  title="Privacy: Delete all preferences"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Profile</span>
                </button>
              )}
            </div>

            {preferences ? (
              <form onSubmit={handleSavePreferences} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-gray-800 block mb-1">
                    Preferred Colours:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {["Baby Pink", "Blush Pink", "Rose Gold", "Ivory", "Cream", "Emerald"].map((c) => {
                      const isSel = preferences.preferred_colors?.includes(c);
                      return (
                        <button
                          type="button"
                          key={c}
                          onClick={() => {
                            const cur = preferences.preferred_colors || [];
                            const updated = cur.includes(c)
                              ? cur.filter((item: string) => item !== c)
                              : [...cur, c];
                            setPreferences({ ...preferences, preferred_colors: updated });
                          }}
                          className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                            isSel
                              ? "bg-brand-500 text-white border-brand-500"
                              : "bg-white text-gray-600 border-gray-200"
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-800 block mb-1">
                    Preferred Categories:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {["Dresses", "Kurtas", "Ethnic Wear", "Tops", "Jeans", "Shoes", "Handbags"].map((cat) => {
                      const isSel = preferences.preferred_categories?.includes(cat);
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => {
                            const cur = preferences.preferred_categories || [];
                            const updated = cur.includes(cat)
                              ? cur.filter((item: string) => item !== cat)
                              : [...cur, cat];
                            setPreferences({ ...preferences, preferred_categories: updated });
                          }}
                          className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                            isSel
                              ? "bg-brand-500 text-white border-brand-500"
                              : "bg-white text-gray-600 border-gray-200"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold text-gray-800 mb-1">
                    <span>Budget Range:</span>
                    <span className="text-brand-600">
                      ₹{preferences.budget_min} – ₹{preferences.budget_max}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1000"
                    max="8000"
                    step="500"
                    value={preferences.budget_max || 4000}
                    onChange={(e) =>
                      setPreferences({ ...preferences, budget_max: Number(e.target.value) })
                    }
                    className="w-full accent-brand-500 h-1.5 bg-gray-200 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Consent Granted</span>
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingPref}
                    className="px-5 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-full text-xs font-semibold shadow-sm transition-all"
                  >
                    {prefSuccess ? "Saved Successfully!" : isSavingPref ? "Saving..." : "Save Style DNA"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <p className="text-xs mb-3">No active Style DNA profile found.</p>
                <button
                  onClick={() =>
                    setPreferences({
                      preferred_colors: ["Baby Pink", "Blush Pink"],
                      preferred_categories: ["Dresses"],
                      budget_min: 500,
                      budget_max: 4000,
                      favorite_occasions: ["Birthdays"],
                      style_tags: ["Romantic"],
                      consent_granted: true,
                    })
                  }
                  className="px-4 py-2 bg-brand-500 text-white rounded-full text-xs font-semibold"
                >
                  Create Style DNA Profile
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Digital Wardrobe */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-3xl border border-brand-100 shadow-soft space-y-6">
            <div className="flex items-center justify-between border-b border-brand-100 pb-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-gray-900">
                  Digital Wardrobe
                </h3>
                <p className="text-xs text-gray-500">
                  Save your own garments & discover matching shop accessories
                </p>
              </div>
              <button
                onClick={() => setIsAddingItem(!isAddingItem)}
                className="px-3.5 py-1.5 bg-brand-50 text-brand-700 hover:bg-brand-100 border border-brand-200 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Garment</span>
              </button>
            </div>

            {/* Add Item Form */}
            {isAddingItem && (
              <form onSubmit={handleAddWardrobeItem} className="p-4 bg-brand-50/40 rounded-2xl border border-brand-200/80 space-y-3">
                <h4 className="text-xs font-bold text-gray-800">Add Wardrobe Garment</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Item Name (e.g. Silk Wrap Blouse)"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white"
                  />
                  <select
                    value={newItemCat}
                    onChange={(e) => setNewItemCat(e.target.value)}
                    className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white font-medium"
                  >
                    <option value="Tops">Tops</option>
                    <option value="Bottoms">Bottoms</option>
                    <option value="Dresses">Dresses</option>
                    <option value="Shoes">Shoes</option>
                    <option value="Bags">Bags</option>
                    <option value="Accessories">Accessories</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Colour (e.g. Blush Pink)"
                    value={newItemColor}
                    onChange={(e) => setNewItemColor(e.target.value)}
                    className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white"
                  />
                  <input
                    type="url"
                    placeholder="Image URL (optional)"
                    value={newItemImg}
                    onChange={(e) => setNewItemImg(e.target.value)}
                    className="px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingItem(false)}
                    className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-brand-500 hover:bg-brand-600 text-white rounded-full text-xs font-semibold"
                  >
                    Save Piece
                  </button>
                </div>
              </form>
            )}

            {/* Wardrobe Items Grid */}
            {wardrobeItems.length === 0 ? (
              <div className="text-center py-16 text-gray-400 space-y-2">
                <Tag className="w-10 h-10 mx-auto text-brand-200" />
                <p className="text-xs">Your digital wardrobe is empty.</p>
                <p className="text-[11px] text-gray-400">Add pieces from your closet to find AI-styled combinations.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {wardrobeItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-3 rounded-2xl border border-brand-100 bg-cream-50/40 relative group"
                  >
                    <img
                      src={item.image_url || "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=300&q=80"}
                      alt={item.item_name}
                      className="w-14 h-16 object-cover rounded-xl shrink-0 bg-white"
                    />
                    <div className="flex-1 min-w-0">
                      <h5 className="font-serif text-xs font-bold text-gray-900 truncate">
                        {item.item_name}
                      </h5>
                      <span className="text-[10px] text-brand-600 font-semibold block">
                        {item.category} {item.color ? `• ${item.color}` : ""}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteWardrobeItem(item.id)}
                      className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                      title="Remove piece"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
