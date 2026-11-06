"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  Plus, Edit, Trash2, Upload, X, Check, Image as ImageIcon, 
  Sparkles, AlertCircle, RefreshCw 
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { ProductType } from "@/components/store/ProductCard";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number>(1);
  const [price, setPrice] = useState<number>(1899);
  const [originalPrice, setOriginalPrice] = useState<number>(2799);
  const [sku, setSku] = useState("");
  const [occasion, setOccasion] = useState("Casual");
  const [styleType, setStyleType] = useState("Modern");

  // Mandatory Image Upload state
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        fetchApi<ProductType[]>("/products"),
        fetchApi<any[]>("/products/categories"),
      ]);
      setProducts(prods || []);
      setCategories(cats || []);
      if (cats && cats.length > 0) setCategoryId(cats[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleImageFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Validate type & size
    for (const f of files) {
      if (!f.type.startsWith("image/")) {
        setErrorMsg("Only image files (JPEG, PNG, WebP) are permitted.");
        return;
      }
      if (f.size > 10 * 1024 * 1024) {
        setErrorMsg("Each file must be under 10 MB.");
        return;
      }
    }

    setErrorMsg(null);
    setImageFiles((prev) => [...prev, ...files]);

    const newPreviews = files.map((f) => URL.createObjectURL(f));
    setImagePreviews((prev) => [...prev, ...newPreviews]);
  };

  const handleRemoveImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !sku) {
      setErrorMsg("Please provide product name and SKU.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setUploadProgress("Creating product in catalog...");

    try {
      // 1. Create Product in DB
      const newProduct = await fetchApi<any>("/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          category_id: categoryId,
          price: Number(price),
          original_price: Number(originalPrice),
          sku,
          occasion,
          style_type: styleType,
        }),
      });

      // 2. Upload images directly via backend/Cloudinary pipeline
      if (imageFiles.length > 0) {
        setUploadProgress(`Uploading ${imageFiles.length} product photographs to storage...`);
        for (let i = 0; i < imageFiles.length; i++) {
          const file = imageFiles[i];
          const formData = new FormData();
          formData.append("file", file);
          formData.append("is_primary", i === 0 ? "true" : "false");

          await fetchApi(`/products/${newProduct.id}/images`, {
            method: "POST",
            body: formData,
          });
        }
      }

      setUploadProgress(null);
      setIsModalOpen(false);
      resetForm();
      await loadData();
      alert(`Product '${newProduct.name}' successfully created and live across customer channels!`);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to create product");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to deactivate '${name}'?`)) return;
    try {
      await fetchApi(`/products/${id}`, { method: "DELETE" });
      await loadData();
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const resetForm = () => {
    setName("");
    setDescription("");
    setSku("");
    setPrice(1899);
    setOriginalPrice(2799);
    setImageFiles([]);
    setImagePreviews([]);
    setErrorMsg(null);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Product Management & Image Uploads
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Add products, upload multiple photographs directly to storage, and manage catalog status.
            </p>
          </div>

          <button
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="px-5 py-2.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-semibold flex items-center gap-2 hover:shadow-md transition-all self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </button>
        </div>

        {/* Product Table */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="py-20 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 text-brand-500 animate-spin" />
              <span>Loading catalogue...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3.5 px-4">Photo</th>
                    <th className="py-3.5 px-4">Product Name & SKU</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Selling Price</th>
                    <th className="py-3.5 px-4">Stock</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <img
                          src={p.primary_image || "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=100&q=80"}
                          alt={p.name}
                          className="w-10 h-12 object-cover rounded-lg bg-slate-100"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 line-clamp-1">{p.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{p.sku}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{p.category_name}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        ₹{p.price.toLocaleString("en-IN")}
                        {p.original_price > p.price && (
                          <span className="text-[10px] text-slate-400 line-through block font-normal">
                            ₹{p.original_price.toLocaleString("en-IN")}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {p.total_available_stock <= 0 ? (
                          <span className="text-red-500 font-bold">0 units</span>
                        ) : p.total_available_stock <= 5 ? (
                          <span className="text-amber-600 font-bold">{p.total_available_stock} units</span>
                        ) : (
                          <span className="text-slate-700">{p.total_available_stock} units</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                          <Check className="w-3 h-3" /> Live
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteProduct(p.id, p.name)}
                          className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                          title="Deactivate Product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ==================== ADD PRODUCT MODAL ==================== */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8">
              <div className="bg-gradient-to-r from-brand-500 to-brand-600 text-white p-6 flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-xl font-bold">Add New Product</h3>
                  <p className="text-xs text-brand-100">Direct image upload to Cloudinary & live catalog</p>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateProduct} className="p-6 sm:p-8 space-y-5">
                {errorMsg && (
                  <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs border border-red-100">
                    {errorMsg}
                  </div>
                )}

                {/* Name & SKU */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Product Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Baby Pink Organza Tiered Gown"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">SKU</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. DRS-ORGANZA-020"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none font-mono"
                    />
                  </div>
                </div>

                {/* Category & Occasion */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Category</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none font-medium"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Occasion</label>
                    <select
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    >
                      <option value="Birthday">Birthday</option>
                      <option value="Wedding">Wedding</option>
                      <option value="Festive">Festive</option>
                      <option value="Party">Party</option>
                      <option value="College">College</option>
                      <option value="Casual">Casual</option>
                      <option value="Restaurant">Restaurant</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Style Type</label>
                    <input
                      type="text"
                      placeholder="Romantic Chic"
                      value={styleType}
                      onChange={(e) => setStyleType(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Pricing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Selling Price (₹)</label>
                    <input
                      type="number"
                      required
                      min="100"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">MRP / Original Price (₹)</label>
                    <input
                      type="number"
                      required
                      min="100"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Description</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Enter garment details, fabrics, cuts, and styling notes..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                  />
                </div>

                {/* Mandatory Product Image Upload Section */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-brand-500" />
                        <span>Product Photographs Upload</span>
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Upload photographs directly from device. Automatic Cloudinary & storage binding.
                      </p>
                    </div>
                    <span className="text-[10px] text-brand-600 font-bold bg-brand-50 px-2 py-0.5 rounded-full">
                      {imageFiles.length} Photos Selected
                    </span>
                  </div>

                  <label className="border-2 border-dashed border-slate-300 hover:border-brand-400 bg-white p-5 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors">
                    <ImageIcon className="w-7 h-7 text-slate-400 mb-1" />
                    <span className="text-xs font-semibold text-slate-700">Choose images from device</span>
                    <span className="text-[10px] text-slate-400">Multiple files supported (JPEG, PNG, WebP)</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFilesChange}
                      className="hidden"
                    />
                  </label>

                  {/* Previews */}
                  {imagePreviews.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {imagePreviews.map((preview, i) => (
                        <div key={i} className="relative w-16 h-20 rounded-xl overflow-hidden border border-slate-200 group">
                          <img src={preview} alt="Upload preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(i)}
                            className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-red-500 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          {i === 0 && (
                            <span className="absolute bottom-0 inset-x-0 bg-brand-500 text-white text-[8px] font-bold text-center py-0.5">
                              Primary
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {uploadProgress && (
                  <div className="text-xs text-brand-600 font-semibold flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{uploadProgress}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs text-slate-600 hover:text-slate-800 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-bold uppercase tracking-wider hover:shadow-md disabled:opacity-50 transition-all"
                  >
                    {isSubmitting ? "Saving Product..." : "Save Product & Publish"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
