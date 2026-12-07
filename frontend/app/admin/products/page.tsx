"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  Plus, Edit, Trash2, Upload, X, Check, Image as ImageIcon, 
  Sparkles, AlertCircle, RefreshCw, ShoppingBag, Boxes, PackagePlus,
  AlertTriangle, ArrowUpRight, TrendingDown
} from "lucide-react";
import { fetchApi, resolveMediaUrl, handleImageError } from "@/lib/api";
import { ProductType } from "@/components/store/ProductCard";

export default function AdminProductsPage() {
  const [activeTab, setActiveTab] = useState<"products" | "inventory">("products");

  // Products State
  const [products, setProducts] = useState<ProductType[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Inventory & Restocking State
  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [restockRecs, setRestockRecs] = useState<any[]>([]);
  const [slowMovingRecs, setSlowMovingRecs] = useState<any[]>([]);
  const [approvingId, setApprovingId] = useState<number | null>(null);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<ProductType | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<{ type: "deleted" | "archived" | "error"; text: string } | null>(null);

  // Form Fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number>(1);
  const [color, setColor] = useState("Emerald Green");
  const [price, setPrice] = useState<number>(1899);
  const [originalPrice, setOriginalPrice] = useState<number>(2799);
  const [sku, setSku] = useState("");
  const [occasion, setOccasion] = useState("Casual");
  const [styleType, setStyleType] = useState("Modern Chic");
  const [material, setMaterial] = useState("Pure Cotton");
  const [length, setLength] = useState("Midi (44 inches)");
  const [sleeves, setSleeves] = useState("Full sleeves");
  const [includes, setIncludes] = useState("Dress only");
  const [sizes, setSizes] = useState("XS,S,M,L,XL");
  const [stockPerSize, setStockPerSize] = useState<number>(15);

  // Image Upload state
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const prodsPromise = fetchApi<ProductType[]>("/products").catch((e) => {
        console.error("Failed /products:", e);
        return [];
      });
      const catsPromise = fetchApi<any[]>("/products/categories").catch((e) => {
        console.error("Failed /products/categories:", e);
        return [];
      });
      const invPromise = fetchApi<any[]>("/admin/inventory").catch((e) => {
        console.error("Failed /admin/inventory:", e);
        return [];
      });
      const restocksPromise = fetchApi<any[]>("/admin/restock/suggestions").catch((e) => {
        console.error("Failed /admin/restock/suggestions:", e);
        return [];
      });
      const unsoldPromise = fetchApi<any[]>("/admin/unsold-rescue").catch((e) => {
        console.error("Failed /admin/unsold-rescue:", e);
        return [];
      });

      const [prods, cats, inv, restocks, unsold] = await Promise.all([
        prodsPromise,
        catsPromise,
        invPromise,
        restocksPromise,
        unsoldPromise,
      ]);
      setProducts(prods || []);
      setCategories(cats || []);
      setInventoryList(inv || []);
      setRestockRecs(restocks || []);
      setSlowMovingRecs(unsold || []);
      if (cats && cats.length > 0) setCategoryId(cats[0].id);
    } catch (err) {
      console.error("Failed to load products and inventory data:", err);
    } finally {
      setIsLoading(false);
    }
  };


  const handleApproveRestock = async (rec: any) => {
    setApprovingId(rec.variant_id);
    try {
      const res = await fetchApi<any>("/admin/actions/approve", {
        method: "POST",
        body: JSON.stringify({
          action_type: "RESTOCK_APPROVED",
          target_id: rec.variant_id,
          custom_value: rec.suggested_restock_units,
          notes: `Approved restock from supplier ${rec.supplier_name}`,
        }),
      });

      alert(res.message);
      await loadData();
    } catch (err: any) {
      alert("Error approving restock: " + err.message);
    } finally {
      setApprovingId(null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleImageFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    for (const f of files) {
      if (!f.type.startsWith("image/")) {
        setErrorMsg("Only image files (JPEG, PNG, WebP) are permitted.");
        return;
      }
      if (f.size > 15 * 1024 * 1024) {
        setErrorMsg("Each file must be under 15MB.");
        return;
      }
    }

    setErrorMsg(null);
    setImageFiles((prev) => [...prev, ...files]);

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveImage = (index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (p: ProductType) => {
    setEditingProduct(p);
    setName(p.name || "");
    setDescription(p.description || "");
    setCategoryId(p.category_id || 1);
    setColor((p as any).color || (p.available_colors?.[0]) || "Standard");
    setPrice(p.price || 0);
    setOriginalPrice(p.original_price || p.price || 0);
    setSku(p.sku || "");
    setOccasion(p.occasion || "Casual");
    setStyleType(p.style_type || "Modern Chic");
    setMaterial(p.material || "Pure Cotton");
    setLength((p as any).length || "Midi (44 inches)");
    setSleeves((p as any).sleeves || "Full sleeves");
    setIncludes((p as any).includes || "Dress only");
    setSizes(p.available_sizes?.join(",") || "XS,S,M,L,XL");
    setStockPerSize(10);
    setImageFiles([]);
    setImagePreviews([]);
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteNotice(null);
    try {
      const res = await fetchApi<{ action?: string; message?: string }>(`/products/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const actionType = res?.action === "archived" ? "archived" : "deleted";
      setDeleteNotice({
        type: actionType,
        text: res?.message || (actionType === "archived" ? "Archived because it has past orders." : "Deleted."),
      });
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      setDeleteNotice({
        type: "error",
        text: err?.message || "Failed to delete product.",
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // If adding a new product, require at least one photo
    if (!editingProduct && imageFiles.length === 0) {
      setErrorMsg("Please select at least one product photo.");
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(editingProduct ? "Updating product specifications..." : "Uploading images & publishing product...");

    try {
      if (editingProduct) {
        // Edit mode: PUT update details
        await fetchApi<any>(`/products/${editingProduct.id}`, {
          method: "PUT",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            category_id: categoryId,
            color,
            occasion,
            style_type: styleType,
            material,
            length,
            sleeves,
            includes,
            price,
            original_price: originalPrice,
            sku: sku.trim() || undefined,
          }),
        });

        // If new image(s) uploaded, attach to product
        if (imageFiles.length > 0) {
          setUploadProgress("Uploading updated product photograph...");
          for (const img of imageFiles) {
            const imgFormData = new FormData();
            imgFormData.append("file", img);
            imgFormData.append("is_primary", "true");
            await fetchApi<any>(`/products/${editingProduct.id}/images`, {
              method: "POST",
              body: imgFormData,
            });
          }
        }

        setSuccessMsg(`Product "${name}" updated successfully!`);
      } else {
        // Create mode: POST create-full
        const formData = new FormData();
        formData.append("name", name);
        formData.append("description", description);
        formData.append("category_id", String(categoryId));
        formData.append("color", color);
        formData.append("occasion", occasion);
        formData.append("style_type", styleType);
        formData.append("material", material);
        formData.append("length", length);
        formData.append("sleeves", sleeves);
        formData.append("includes", includes);
        formData.append("price", String(price));
        formData.append("original_price", String(originalPrice));
        if (sku.trim()) formData.append("sku", sku.trim());
        formData.append("sizes", sizes);
        formData.append("stock_per_size", String(stockPerSize));

        imageFiles.forEach((f) => {
          formData.append("images", f);
        });

        await fetchApi<any>("/products/create-full", {
          method: "POST",
          body: formData,
        });

        setSuccessMsg(`Product "${name}" published successfully!`);
      }

      await loadData();
      setTimeout(() => {
        setIsModalOpen(false);
        resetForm();
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save product.");
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const resetForm = () => {
    setEditingProduct(null);
    setName("");
    setDescription("");
    setSku("");
    setPrice(1899);
    setOriginalPrice(2799);
    setColor("Emerald Green");
    setOccasion("Casual");
    setStyleType("Modern Chic");
    setMaterial("Pure Cotton");
    setLength("Midi (44 inches)");
    setSleeves("Full sleeves");
    setIncludes("Dress only");
    setSizes("XS,S,M,L,XL");
    setStockPerSize(15);
    setImageFiles([]);
    setImagePreviews([]);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header with Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Products & Stock
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage garment catalogue, multi-variant stock levels, and restocking.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadData}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-4 h-4 text-emerald-600 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            {activeTab === "products" && (
              <button
                onClick={handleOpenAdd}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 gap-4">
          <button
            onClick={() => setActiveTab("products")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors border-b-2 ${
              activeTab === "products"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Catalogue & Products ({products.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("inventory")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors border-b-2 ${
              activeTab === "inventory"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>Live Stock & Restocking ({inventoryList.length} variants)</span>
          </button>
        </div>

        {/* TAB 1: PRODUCTS CATALOGUE */}
        {activeTab === "products" && (
          <div className="space-y-6">
            {deleteNotice && (
              <div
                className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 ${
                  deleteNotice.type === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : deleteNotice.type === "archived"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-emerald-50 border-emerald-200 text-emerald-900"
                }`}
              >
                <div className="flex items-center gap-2">
                  {deleteNotice.type === "error" ? (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : deleteNotice.type === "archived" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>{deleteNotice.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteNotice(null)}
                  className="p-1 rounded-lg hover:bg-black/5 text-current cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Active Catalogue Dresses
                </span>
                <span className="text-xs text-slate-500">
                  Manage dresses, inventory stock levels, and pricing.
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-xs">
                    <tr>
                      <th className="py-3.5 px-4">Product</th>
                      <th className="py-3.5 px-4">SKU</th>
                      <th className="py-3.5 px-4">Price</th>
                      <th className="py-3.5 px-4">Stock</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((p) => {
                      const totalStock = (p.total_available_stock !== undefined && p.total_available_stock !== null)
                        ? p.total_available_stock
                        : ((p as any).variants ? (p as any).variants.reduce((acc: number, v: any) => acc + (v.stock || 0), 0) : (p as any).stock_level || 0);

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-14 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                                <img
                                  src={resolveMediaUrl(p.primary_image || (p as any).images?.[0]?.url)}
                                  alt={p.name}
                                  onError={handleImageError}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <h4 className="font-bold text-slate-900 text-sm">{p.name}</h4>
                                <span className="text-xs text-slate-500">{p.category_name || (p as any).category?.name || "Dress"}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-medium text-slate-800 text-xs">
                            {p.sku}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">₹{p.price?.toLocaleString("en-IN")}</div>
                            {p.original_price && p.original_price > p.price && (
                              <div className="text-xs text-slate-400 line-through">
                                ₹{p.original_price?.toLocaleString("en-IN")}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-800">
                            {totalStock > 3 ? (
                              <span className="text-emerald-700 font-semibold">{totalStock} units</span>
                            ) : totalStock > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Only {totalStock} left
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Out of stock
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(p)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5 text-slate-500" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteNotice(null);
                                  setDeleteTarget(p);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                              <a
                                href={`/products/${p.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors"
                              >
                                View in Store
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE INVENTORY & RESTOCKING */}
        {activeTab === "inventory" && (
          <div className="space-y-6">
            {/* Smart Restocking Recommendations */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
                    <PackagePlus className="w-5 h-5 text-emerald-600" />
                    <span>Smart Restocking Recommendations</span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Calculated using sales velocity, supplier lead time, and safety buffers. Requires admin approval.
                  </p>
                </div>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                  {restockRecs.length} Action Items
                </span>
              </div>

              {restockRecs.length === 0 ? (
                <div className="text-center py-6 text-sm text-emerald-700 font-medium">
                  ✓ All dress variants are currently above reorder safety points.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {restockRecs.map((rec) => (
                    <div
                      key={rec.variant_id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-slate-900 truncate">{rec.product_name}</span>
                          <span
                            className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              rec.urgency === "critical"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {rec.urgency}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600">
                          Variant: <span className="font-mono text-slate-800 font-medium">{rec.sku}</span> ({rec.size}, {rec.color})
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-3 p-3 bg-white rounded-xl border border-slate-200 text-xs">
                          <div>
                            <span className="text-slate-500 block">Available:</span>
                            <span className="font-bold text-slate-900">{rec.current_available} units</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Weekly Sales:</span>
                            <span className="font-bold text-slate-900">{rec.sales_velocity_weekly} units/wk</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Lead Time:</span>
                            <span className="font-bold text-slate-900">{rec.supplier_lead_time_days} days</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Estimated Cost:</span>
                            <span className="font-bold text-emerald-700">₹{rec.estimated_cost.toLocaleString("en-IN")}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleApproveRestock(rec)}
                        disabled={approvingId === rec.variant_id}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {approvingId === rec.variant_id
                            ? "Approving Order..."
                            : `Approve Restock (${rec.suggested_restock_units} units)`}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Slow-Moving Products & Clearance Suggestions */}
            {slowMovingRecs.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
                      <TrendingDown className="w-5 h-5 text-amber-600" />
                      <span>Slow-Moving Products & Clearance Suggestions</span>
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Products with low 30-day velocity identified for promotional bundling, flash clearance, or seasonal styling.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                    {slowMovingRecs.length} Suggestions
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {slowMovingRecs.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-slate-900 truncate">{item.product_name}</span>
                          <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            Slow Mover
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 mt-1">
                          Stock on hand: <span className="font-bold text-slate-900">{item.stock_on_hand} units</span> • Sold (30d): <span className="font-bold text-slate-900">{item.units_sold_30d}</span>
                        </div>

                        <div className="mt-3 p-3 bg-white rounded-xl border border-slate-200 text-xs space-y-1.5">
                          <div className="text-emerald-800 font-semibold flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{item.suggested_bundle}</span>
                          </div>
                          <div className="text-slate-600 text-[11px] leading-relaxed">
                            <span className="font-semibold text-slate-700">Action:</span> {item.recommended_action}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Live Variant Stock Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <h3 className="font-serif text-base font-bold text-slate-900">
                  Multi-Variant Stock Levels
                </h3>
                <span className="text-xs text-slate-500">
                  Real-time stock tracking across sizes and colors
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-xs">
                    <tr>
                      <th className="py-3 px-4">Variant SKU</th>
                      <th className="py-3 px-4">Product Name</th>
                      <th className="py-3 px-4">Size & Colour</th>
                      <th className="py-3 px-4">Available</th>
                      <th className="py-3 px-4">Reserved</th>
                      <th className="py-3 px-4">Incoming</th>
                      <th className="py-3 px-4">Total Stock</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inventoryList.map((item) => (
                      <tr key={item.variant_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-800 text-xs">{item.sku_variant}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{item.product_name}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {item.size} • {item.color}
                        </td>
                        <td className="py-3 px-4 font-bold">
                          {item.available_stock <= 0 ? (
                            <span className="text-red-600">0</span>
                          ) : item.available_stock <= item.reorder_point ? (
                            <span className="text-amber-700">{item.available_stock}</span>
                          ) : (
                            <span className="text-emerald-700">{item.available_stock}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{item.reserved_stock}</td>
                        <td className="py-3 px-4 text-blue-700 font-medium">{item.incoming_stock}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{item.total_stock}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                              item.status === "Out of Stock"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : item.status === "Low Stock"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Add Product Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-serif text-xl font-bold text-slate-900">
                    {editingProduct ? "Edit Product Specifications" : "Add New Product"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {editingProduct ? "Update dress specifications, inventory details, and photography." : "Create catalogue dress with high-resolution photography."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Product Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Celestial Blue Flowy Maxi Gown"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Product SKU (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. DRS-MAXI-006 (leave blank to auto-generate)"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Category *</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-medium"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Colour *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Emerald Green, Rose Pink"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Occasion *</label>
                    <select
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="Casual">Casual</option>
                      <option value="Wedding">Wedding</option>
                      <option value="Festive">Festive</option>
                      <option value="Party">Party</option>
                      <option value="Birthday">Birthday</option>
                      <option value="College">College</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Material / Fabric *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Chanderi Silk, Pure Cotton"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Length *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Midi (44 inches), Floor Length"
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Sleeves *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Full sleeves, Sleeveless, 3/4th"
                      value={sleeves}
                      onChange={(e) => setSleeves(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Includes (Package Details) *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dress only, 3-Piece with Dupatta, Top + Jeans"
                      value={includes}
                      onChange={(e) => setIncludes(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Style Type</label>
                    <input
                      type="text"
                      placeholder="e.g. Modern Chic, Heritage Elegance"
                      value={styleType}
                      onChange={(e) => setStyleType(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Selling Price (₹) *</label>
                    <input
                      type="number"
                      required
                      min="100"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">MRP / Original Price (₹)</label>
                    <input
                      type="number"
                      min="100"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Available Sizes (comma-separated) *</label>
                    <input
                      type="text"
                      required
                      placeholder="XS, S, M, L, XL"
                      value={sizes}
                      onChange={(e) => setSizes(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Initial Stock Per Size *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={stockPerSize}
                      onChange={(e) => setStockPerSize(Number(e.target.value))}
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Description (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Enter garment details, fabrics, cuts, and styling notes..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Current Photo Preview if in Edit Mode */}
                {editingProduct && (
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3.5">
                    <div className="w-14 h-16 rounded-xl overflow-hidden bg-white shrink-0 border border-slate-300 shadow-2xs">
                      <img
                        src={resolveMediaUrl(editingProduct.primary_image || (editingProduct as any).images?.[0]?.url)}
                        alt="Current Product Photo"
                        onError={handleImageError}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold text-slate-900">Current Product Photo</p>
                      <p className="text-slate-600">
                        To replace this photo, select a new image below. If left empty, the current photo will remain active.
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{editingProduct ? "Replace / Update Photograph" : "Product Photographs Upload"}</span>
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {editingProduct ? "Upload a new high-resolution image to replace the current photo." : "Select clear garment images from your device."}
                      </p>
                    </div>
                    <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {imageFiles.length} Photos Selected
                    </span>
                  </div>

                  <label className="border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white p-5 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors">
                    <ImageIcon className="w-8 h-8 text-slate-400 mb-1" />
                    <span className="text-sm font-semibold text-slate-700">Choose images from device</span>
                    <span className="text-xs text-slate-400">JPEG, PNG, WebP supported</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageFilesChange}
                      className="hidden"
                    />
                  </label>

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
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {uploadProgress && (
                  <div className="text-xs text-emerald-700 font-semibold flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{uploadProgress}</span>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-sm disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {isSubmitting
                      ? (editingProduct ? "Saving Changes..." : "Saving Product...")
                      : (editingProduct ? "Update Product" : "Save Product & Publish")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {deleteTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm product deletion"
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !isDeleting && setDeleteTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    Delete Product
                  </h3>
                  <p className="text-sm text-slate-700">
                    Are you sure you want to delete <span className="font-bold text-slate-900">{deleteTarget.name}</span>?
                  </p>
                  <p className="text-xs text-slate-500 pt-1">
                    If it has no past orders, it will be deleted permanently. If it has past orders, it will be archived to keep order history intact.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isDeleting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
