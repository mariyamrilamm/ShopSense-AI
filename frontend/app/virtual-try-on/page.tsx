"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { 
  Wand2, Upload, Trash2, ShieldCheck, AlertCircle, 
  Check, Sparkles, RefreshCw, ShoppingBag 
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { ProductType } from "@/components/store/ProductCard";
import { useCart } from "@/lib/cartContext";

function VirtualTryOnContent() {
  const searchParams = useSearchParams();
  const initialProductId = searchParams.get("productId");
  const { addToCart } = useCart();

  const [products, setProducts] = useState<ProductType[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductType | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [addedSuccess, setAddedSuccess] = useState(false);

  useEffect(() => {
    fetchApi<ProductType[]>("/products")
      .then((data) => {
        setProducts(data);
        if (initialProductId) {
          const match = data.find((p) => p.id === Number(initialProductId));
          if (match) {
            setSelectedProduct(match);
            setSelectedColor(match.available_colors[0] || "");
          }
        } else if (data.length > 0) {
          setSelectedProduct(data[0]);
          setSelectedColor(data[0].available_colors[0] || "");
        }
      })
      .catch((err) => console.error(err));
  }, [initialProductId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please upload a valid image file (JPEG, PNG, WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Image size exceeds 10 MB limit.");
      return;
    }

    setErrorMsg(null);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleGenerateTryOn = async () => {
    if (!selectedProduct) {
      setErrorMsg("Please select a garment to try on.");
      return;
    }
    if (!photoFile) {
      setErrorMsg("Please upload your photograph.");
      return;
    }
    if (!consentGiven) {
      setErrorMsg("Please check the consent box to authorize AI image processing.");
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append("product_id", selectedProduct.id.toString());
      formData.append("consent_given", "true");
      formData.append("photo", photoFile);
      if (selectedColor) {
        formData.append("color_preference", selectedColor);
      }

      const res = await fetchApi<any>("/try-on", {
        method: "POST",
        body: formData,
      });

      setResult(res);
    } catch (err: any) {
      setErrorMsg(err.message || "Virtual Try-On generation failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!result?.session_id) return;
    try {
      await fetchApi(`/try-on/${result.session_id}`, { method: "DELETE" });
      setResult(null);
      setPhotoFile(null);
      setPhotoPreview(null);
      alert("Uploaded photo and try-on session have been permanently deleted.");
    } catch (err) {
      alert("Error deleting session data.");
    }
  };

  const handleAddToCart = async () => {
    if (!selectedProduct) return;
    await addToCart(selectedProduct.id, undefined, 1);
    setAddedSuccess(true);
    setTimeout(() => setAddedSuccess(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Studio Header */}
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold">
          <Wand2 className="w-3.5 h-3.5 text-brand-500" />
          <span>ShopSense AI Neural Fitting Studio</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900">
          Virtual Garment Try-On
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          Upload your portrait or full-length photo to preview how silhouettes, fabrics, and blush tones coordinate with your personal style.
        </p>
      </div>

      {errorMsg && (
        <div className="max-w-3xl mx-auto mb-6 p-4 rounded-2xl bg-red-50 text-red-700 border border-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Product Selection & Controls */}
        <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-3xl border border-brand-100 shadow-soft space-y-6">
          <h3 className="font-serif text-lg font-bold text-gray-900 border-b border-brand-100 pb-3 flex items-center justify-between">
            <span>Step 1: Choose Garment</span>
            <span className="text-xs text-brand-600 font-sans font-medium">
              {products.length} Garments Ready
            </span>
          </h3>

          {/* Product Selector Horizontal Slider */}
          <div className="flex gap-3 overflow-x-auto pb-3 scrollbar-none">
            {products.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedProduct(p);
                  setSelectedColor(p.available_colors[0] || "");
                }}
                className={`w-28 shrink-0 text-left rounded-2xl p-2 border transition-all ${
                  selectedProduct?.id === p.id
                    ? "border-brand-500 bg-brand-50 shadow-sm"
                    : "border-gray-200 bg-white hover:border-brand-200"
                }`}
              >
                <img
                  src={p.primary_image || "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=200&q=80"}
                  alt={p.name}
                  className="w-full h-24 object-cover rounded-xl mb-1.5"
                />
                <div className="text-[11px] font-bold text-gray-900 truncate">{p.name}</div>
                <div className="text-[10px] text-brand-600 font-bold">₹{p.price.toLocaleString("en-IN")}</div>
              </button>
            ))}
          </div>

          {/* Color Variations */}
          {selectedProduct && selectedProduct.available_colors.length > 0 && (
            <div>
              <span className="text-xs font-semibold text-gray-700 block mb-2">
                Garment Colour Variation:
              </span>
              <div className="flex flex-wrap gap-2">
                {selectedProduct.available_colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedColor(c)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                      selectedColor === c
                        ? "bg-brand-500 text-white border-brand-500 font-semibold"
                        : "bg-white text-gray-700 border-gray-200 hover:border-brand-300"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Photo Upload */}
          <div className="pt-4 border-t border-brand-100">
            <h4 className="font-serif text-base font-bold text-gray-900 mb-2">
              Step 2: Upload Your Photograph
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              For best results, upload a clear front-facing portrait or full-body photo in good lighting.
            </p>

            <label className="border-2 border-dashed border-brand-200 hover:border-brand-400 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer bg-brand-50/30 transition-colors">
              <Upload className="w-8 h-8 text-brand-400 mb-2" />
              <span className="text-xs font-semibold text-gray-700">
                {photoFile ? photoFile.name : "Click to browse or drop photograph"}
              </span>
              <span className="text-[10px] text-gray-400 mt-1">Supports JPEG, PNG, WebP (Max 10 MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {photoPreview && (
              <div className="mt-3 flex items-center gap-3 bg-brand-50/50 p-2.5 rounded-xl border border-brand-100">
                <img src={photoPreview} alt="User Preview" className="w-12 h-14 object-cover rounded-lg" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-gray-800 truncate">{photoFile?.name}</div>
                  <div className="text-[10px] text-emerald-600 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Validated Image
                  </div>
                </div>
                <button
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-red-500"
                  title="Remove photo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Step 3: Consent Checkbox */}
          <div className="p-4 bg-brand-50/40 rounded-2xl border border-brand-100/80 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="accent-brand-500 w-4 h-4 rounded mt-0.5 shrink-0"
              />
              <span className="text-xs text-gray-700 leading-snug">
                I give consent to ShopSense AI to process my uploaded photograph strictly for garment fitting preview. I retain full rights to delete my photograph and session data at any time.
              </span>
            </label>
            <div className="flex items-center gap-1.5 text-[10px] text-gray-400 pl-6">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Consent-based privacy compliant</span>
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerateTryOn}
            disabled={isProcessing || !photoFile || !consentGiven}
            className="w-full py-3.5 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-full text-xs font-bold uppercase tracking-wider hover:shadow-lg hover:shadow-brand-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Generating Neural Fitting Preview...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generate Try-On Preview</span>
              </>
            )}
          </button>
        </div>

        {/* Right Column: Interactive Fitting Preview & Styling Advice */}
        <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-3xl border border-brand-100 shadow-soft flex flex-col justify-between min-h-[580px]">
          <div>
            <div className="flex items-center justify-between border-b border-brand-100 pb-3 mb-4">
              <h3 className="font-serif text-lg font-bold text-gray-900">
                Studio Output Preview
              </h3>
              {result && (
                <button
                  onClick={handleDeleteSession}
                  className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-medium transition-colors"
                  title="Permanently Delete Uploaded Photograph"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete My Photo</span>
                </button>
              )}
            </div>

            {isProcessing ? (
              <div className="aspect-[3/4] bg-cream-50 rounded-2xl border border-brand-200 flex flex-col items-center justify-center space-y-3 p-6 text-center">
                <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
                <h4 className="font-serif text-base font-bold text-gray-800">
                  Synthesizing Garment Drape & Silhouette
                </h4>
                <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                  Analyzing garment texture, fabric weight, and color harmony against uploaded model reference.
                </p>
              </div>
            ) : result ? (
              <div className="space-y-4">
                {/* Result Image Preview */}
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden border-2 border-brand-200 shadow-md bg-cream-50 group">
                  <img
                    src={result.result_image_url}
                    alt="Try-On Result"
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute top-3 left-3 bg-brand-600/90 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full">
                    AI Visual Fitting Reference
                  </div>
                </div>

                {/* Disclaimer Alert */}
                <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 text-xs leading-relaxed">
                  <p className="font-semibold mb-0.5">Visual Approximation Disclaimer</p>
                  <p>{result.notice}</p>
                </div>

                {/* Styling Advice list */}
                {result.styling_tips && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-xs font-bold text-gray-800 block">Styling Recommendations:</span>
                    {result.styling_tips.map((tip: string, idx: number) => (
                      <div key={idx} className="text-xs text-gray-600 flex items-start gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-[3/4] bg-cream-50/50 rounded-2xl border-2 border-dashed border-brand-200 flex flex-col items-center justify-center p-8 text-center space-y-3 text-gray-400">
                <Wand2 className="w-12 h-12 text-brand-300" />
                <h4 className="font-serif text-base font-bold text-gray-600">
                  Ready to Preview
                </h4>
                <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                  Select a garment, upload your photograph, and click Generate to see the neural fitting preview.
                </p>
              </div>
            )}
          </div>

          {/* Bottom Action */}
          {selectedProduct && (
            <div className="pt-6 border-t border-brand-100 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-500">Selected Garment:</span>
                <div className="font-serif text-sm font-bold text-gray-900">{selectedProduct.name}</div>
                <div className="text-xs font-bold text-brand-600">₹{selectedProduct.price.toLocaleString("en-IN")}</div>
              </div>
              <button
                onClick={handleAddToCart}
                className={`px-6 py-2.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all ${
                  addedSuccess
                    ? "bg-emerald-600 text-white"
                    : "bg-brand-500 hover:bg-brand-600 text-white"
                }`}
              >
                {addedSuccess ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{addedSuccess ? "Added to Bag" : "Add Garment to Bag"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VirtualTryOnPage() {
  return (
    <div className="min-h-screen bg-cream-50 flex flex-col">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading Try-On Studio...</div>}>
          <VirtualTryOnContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
