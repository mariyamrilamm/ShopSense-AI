"use client";

import React, { useState, useEffect } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { 
  TrendingUp, ShoppingBag, DollarSign, Users, AlertTriangle, 
  Sparkles, PackageCheck, ArrowUpRight, RefreshCw
} from "lucide-react";
import { fetchApi } from "@/lib/api";

export default function AdminOverviewPage() {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<"7d" | "30d" | "1y" | "all">("7d");
  const [ownerEmailInput, setOwnerEmailInput] = useState<string>("kudshiyakathooon@gmail.com");
  const [isSavingEmail, setIsSavingEmail] = useState<boolean>(false);
  const [emailSaveMessage, setEmailSaveMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [deliveryMinDays, setDeliveryMinDays] = useState<number>(1);
  const [deliveryMaxDays, setDeliveryMaxDays] = useState<number>(2);
  const [isSavingDelivery, setIsSavingDelivery] = useState<boolean>(false);
  const [deliverySaveMessage, setDeliverySaveMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [returnWindowDays, setReturnWindowDays] = useState<number>(7);
  const [pickupDays, setPickupDays] = useState<number>(2);
  const [isSavingReturnSettings, setIsSavingReturnSettings] = useState<boolean>(false);
  const [returnSaveMessage, setReturnSaveMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [shopName, setShopName] = useState<string>("ShopSense AI Boutique");
  const [shopAddress, setShopAddress] = useState<string>("");
  const [shopPhone, setShopPhone] = useState<string>("");
  const [gstNumber, setGstNumber] = useState<string>("");
  const [deliveryCharge, setDeliveryCharge] = useState<string>("0");
  const [isSavingShop, setIsSavingShop] = useState<boolean>(false);
  const [shopSaveMessage, setShopSaveMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [negotiationEnabled, setNegotiationEnabled] = useState<boolean>(true);
  const [negotiationMaxPct, setNegotiationMaxPct] = useState<string>("5");
  const [negotiationMinOrder, setNegotiationMinOrder] = useState<string>("1500");
  const [isSavingNegotiation, setIsSavingNegotiation] = useState<boolean>(false);
  const [negotiationSaveMessage, setNegotiationSaveMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApi<any>("/admin/analytics");
      setData(res);
    } catch (err) {
      console.error("Failed to load analytics:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSettings = async () => {
    try {
      const res = await fetchApi<{
        owner_contact_email: string;
        delivery_min_days?: number;
        delivery_max_days?: number;
        delivery_estimate?: string;
        return_window_days?: number;
        pickup_days?: number;
        shop_name?: string;
        shop_address?: string;
        shop_phone?: string;
        gst_number?: string;
        delivery_charge?: number;
        negotiation_enabled?: boolean;
        negotiation_max_discount_pct?: number;
        negotiation_min_order_amount?: number;
      }>("/admin/settings");
      if (res?.owner_contact_email) {
        setOwnerEmailInput(res.owner_contact_email);
      }
      if (typeof res?.delivery_min_days === "number") {
        setDeliveryMinDays(res.delivery_min_days);
      }
      if (typeof res?.delivery_max_days === "number") {
        setDeliveryMaxDays(res.delivery_max_days);
      }
      if (typeof res?.return_window_days === "number") {
        setReturnWindowDays(res.return_window_days);
      }
      if (typeof res?.pickup_days === "number") {
        setPickupDays(res.pickup_days);
      }
      if (typeof res?.shop_name === "string") setShopName(res.shop_name);
      if (typeof res?.shop_address === "string") setShopAddress(res.shop_address);
      if (typeof res?.shop_phone === "string") setShopPhone(res.shop_phone);
      if (typeof res?.gst_number === "string") setGstNumber(res.gst_number);
      if (typeof res?.delivery_charge === "number") setDeliveryCharge(String(res.delivery_charge));
      if (typeof res?.negotiation_enabled === "boolean") setNegotiationEnabled(res.negotiation_enabled);
      if (typeof res?.negotiation_max_discount_pct === "number") setNegotiationMaxPct(String(res.negotiation_max_discount_pct));
      if (typeof res?.negotiation_min_order_amount === "number") setNegotiationMinOrder(String(res.negotiation_min_order_amount));
    } catch (err) {
      console.error("Failed to load admin settings:", err);
    }
  };

  const handleSaveShopSettings = async () => {
    const chargeVal = Number(deliveryCharge || "0");
    if (Number.isNaN(chargeVal) || chargeVal < 0) {
      setShopSaveMessage({ text: "Delivery charge must be 0 or higher.", type: "error" });
      return;
    }
    setIsSavingShop(true);
    setShopSaveMessage(null);
    try {
      const res = await fetchApi<{
        shop_name: string;
        shop_address: string;
        shop_phone: string;
        gst_number: string;
        delivery_charge: number;
      }>("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          shop_name: shopName.trim(),
          shop_address: shopAddress.trim(),
          shop_phone: shopPhone.trim(),
          gst_number: gstNumber.trim(),
          delivery_charge: chargeVal,
        }),
      });
      if (typeof res?.shop_name === "string") setShopName(res.shop_name);
      if (typeof res?.shop_address === "string") setShopAddress(res.shop_address);
      if (typeof res?.shop_phone === "string") setShopPhone(res.shop_phone);
      if (typeof res?.gst_number === "string") setGstNumber(res.gst_number);
      if (typeof res?.delivery_charge === "number") setDeliveryCharge(String(res.delivery_charge));
      setShopSaveMessage({ text: "Shop & invoice settings saved!", type: "success" });
      setTimeout(() => setShopSaveMessage(null), 5000);
    } catch (err: any) {
      setShopSaveMessage({ text: err?.message || "Failed to save shop settings.", type: "error" });
    } finally {
      setIsSavingShop(false);
    }
  };

  const handleSaveNegotiationSettings = async () => {
    const pct = Number(negotiationMaxPct || "0");
    const minOrd = Number(negotiationMinOrder || "0");
    if (Number.isNaN(pct) || pct < 0 || pct > 10) {
      setNegotiationSaveMessage({ text: "Max bargain discount must be between 0% and 10%.", type: "error" });
      return;
    }
    if (Number.isNaN(minOrd) || minOrd < 0) {
      setNegotiationSaveMessage({ text: "Minimum order amount cannot be negative.", type: "error" });
      return;
    }
    setIsSavingNegotiation(true);
    setNegotiationSaveMessage(null);
    try {
      const res = await fetchApi<{
        negotiation_enabled: boolean;
        negotiation_max_discount_pct: number;
        negotiation_min_order_amount: number;
      }>("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          negotiation_enabled: negotiationEnabled,
          negotiation_max_discount_pct: pct,
          negotiation_min_order_amount: minOrd,
        }),
      });
      if (typeof res?.negotiation_enabled === "boolean") setNegotiationEnabled(res.negotiation_enabled);
      if (typeof res?.negotiation_max_discount_pct === "number") setNegotiationMaxPct(String(res.negotiation_max_discount_pct));
      if (typeof res?.negotiation_min_order_amount === "number") setNegotiationMinOrder(String(res.negotiation_min_order_amount));
      setNegotiationSaveMessage({ text: "Negotiation rules saved!", type: "success" });
      setTimeout(() => setNegotiationSaveMessage(null), 5000);
    } catch (err: any) {
      setNegotiationSaveMessage({ text: err?.message || "Failed to save negotiation rules.", type: "error" });
    } finally {
      setIsSavingNegotiation(false);
    }
  };

  const handleSaveReturnSettings = async () => {
    const winVal = Number(returnWindowDays);
    const pickVal = Number(pickupDays);
    if (!Number.isInteger(winVal) || winVal < 1 || winVal > 90) {
      setReturnSaveMessage({ text: "Return window days must be between 1 and 90.", type: "error" });
      return;
    }
    if (!Number.isInteger(pickVal) || pickVal < 1 || pickVal > 30) {
      setReturnSaveMessage({ text: "Pickup days must be between 1 and 30.", type: "error" });
      return;
    }
    setIsSavingReturnSettings(true);
    setReturnSaveMessage(null);
    try {
      const res = await fetchApi<{ return_window_days: number; pickup_days: number }>("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ return_window_days: winVal, pickup_days: pickVal }),
      });
      if (typeof res?.return_window_days === "number") setReturnWindowDays(res.return_window_days);
      if (typeof res?.pickup_days === "number") setPickupDays(res.pickup_days);
      setReturnSaveMessage({
        text: `Saved! Return window: ${res.return_window_days} days, Pickup: ${res.pickup_days} days.`,
        type: "success",
      });
      setTimeout(() => setReturnSaveMessage(null), 5000);
    } catch (err: any) {
      setReturnSaveMessage({ text: err?.message || "Failed to save return settings.", type: "error" });
    } finally {
      setIsSavingReturnSettings(false);
    }
  };

  const handleSaveDeliveryTime = async () => {
    const minVal = Number(deliveryMinDays);
    const maxVal = Number(deliveryMaxDays);
    if (!Number.isInteger(minVal) || !Number.isInteger(maxVal) || minVal < 1 || maxVal < 1) {
      setDeliverySaveMessage({ text: "Delivery days must be whole numbers of at least 1.", type: "error" });
      return;
    }
    if (maxVal < minVal) {
      setDeliverySaveMessage({ text: "Maximum days must be greater than or equal to minimum days.", type: "error" });
      return;
    }
    if (maxVal > 90) {
      setDeliverySaveMessage({ text: "Maximum delivery days cannot exceed 90.", type: "error" });
      return;
    }

    setIsSavingDelivery(true);
    setDeliverySaveMessage(null);
    try {
      const res = await fetchApi<{
        delivery_min_days: number;
        delivery_max_days: number;
        delivery_estimate: string;
      }>("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          delivery_min_days: minVal,
          delivery_max_days: maxVal,
        }),
      });
      if (typeof res?.delivery_min_days === "number") setDeliveryMinDays(res.delivery_min_days);
      if (typeof res?.delivery_max_days === "number") setDeliveryMaxDays(res.delivery_max_days);
      setDeliverySaveMessage({
        text: `Delivery time saved! Orders will show: "Your order will be delivered in ${res?.delivery_estimate || `${minVal} to ${maxVal} days`}."`,
        type: "success",
      });
      setTimeout(() => setDeliverySaveMessage(null), 5000);
    } catch (err: any) {
      console.error("Failed to update delivery settings:", err);
      setDeliverySaveMessage({ text: err?.message || "Failed to update delivery time. Please try again.", type: "error" });
    } finally {
      setIsSavingDelivery(false);
    }
  };

  const handleSaveEmail = async () => {
    if (!ownerEmailInput.trim() || !ownerEmailInput.includes("@")) {
      setEmailSaveMessage({ text: "Please enter a valid email address.", type: "error" });
      return;
    }
    setIsSavingEmail(true);
    setEmailSaveMessage(null);
    try {
      const res = await fetchApi<{ owner_contact_email: string }>("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ owner_contact_email: ownerEmailInput.trim() }),
      });
      if (res?.owner_contact_email) {
        setOwnerEmailInput(res.owner_contact_email);
      }
      setEmailSaveMessage({ text: "Owner contact email updated successfully! Chatbot will now use this email.", type: "success" });
      setTimeout(() => setEmailSaveMessage(null), 4000);
    } catch (err: any) {
      console.error("Failed to update settings:", err);
      setEmailSaveMessage({ text: "Failed to update email setting. Please try again.", type: "error" });
    } finally {
      setIsSavingEmail(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
    loadSettings();
  }, []);

  if (isLoading || !data) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
          <span className="text-sm text-slate-600 font-medium">Loading sales analytics & forecasts...</span>
        </div>
      </AdminLayout>
    );
  }

  const currentPeriod = data?.sales_by_period?.[selectedPeriod] || {
    label: selectedPeriod === "7d" ? "Last 7 Days" : selectedPeriod === "30d" ? "1 Month" : selectedPeriod === "1y" ? "1 Year" : "All Time",
    sales: data?.total_sales || 0,
    orders: data?.total_orders || 0,
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
              Overview (Sales Analytics)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Store revenue performance, sales forecasts, demand scoring, and inventory health.
            </p>
          </div>
          <button
            onClick={loadAnalytics}
            className="px-4 py-2 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-2xs self-start cursor-pointer transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-emerald-600" />
            <span>Refresh Analytics</span>
          </button>
        </div>

        {/* Timeframe Filter Tabs & Dropdown */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>Select Sales Timeframe:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["7d", "30d", "1y", "all"] as const).map((periodKey) => {
              const info = data?.sales_by_period?.[periodKey] || { label: periodKey, sales: 0, orders: 0 };
              const isActive = selectedPeriod === periodKey;
              return (
                <button
                  key={periodKey}
                  type="button"
                  onClick={() => setSelectedPeriod(periodKey)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <span>{info.label}</span>
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                      isActive ? "bg-emerald-700 text-white" : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    ₹{info.sales?.toLocaleString("en-IN")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Total Sales */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="font-medium">Revenue ({currentPeriod.label})</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div className="font-sans text-3xl font-bold text-slate-900">
              ₹{currentPeriod.sales.toLocaleString("en-IN")}
            </div>
            <div className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
              <ArrowUpRight className="w-4 h-4" />
              <span>Verified sales in {currentPeriod.label}</span>
            </div>
          </div>

          {/* Orders */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="font-medium">Orders ({currentPeriod.label})</span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <div className="font-sans text-3xl font-bold text-slate-900">
              {currentPeriod.orders}
            </div>
            <div className="text-xs text-slate-600 font-medium">
              Orders placed in {currentPeriod.label}
            </div>
          </div>

          {/* Active Products */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="font-medium">Active Products</span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <PackageCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="font-sans text-3xl font-bold text-slate-900">
              {data.total_products}
            </div>
            <div className="text-xs text-slate-600 font-medium">
              7 Active Catalogue Dresses
            </div>
          </div>

          {/* Stock Alerts */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="font-medium">Stock Alerts</span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-sans text-3xl font-bold text-amber-700">
                {data.low_stock_count}
              </span>
              <span className="text-xs text-slate-600 font-medium">Low Stock</span>
            </div>
            <div className="text-xs text-slate-600 font-medium">
              {data.out_of_stock_count} out-of-stock variants
            </div>
          </div>
        </div>

        {/* Charts Section: Actual Sales vs AI Predictions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900">
                  Actual Sales Data vs. AI Predictive Forecast
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Monthly performance comparison across historical demand signals
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-600" />
                  <span>Actual Sales</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-slate-300" />
                  <span>AI Predicted</span>
                </div>
              </div>
            </div>

            {/* Visual Bar Graph */}
            <div className="pt-2 space-y-5">
              {data.sales_vs_predicted?.map((item: any) => {
                const maxVal = 450000;
                const actPct = Math.round((item.actual_sales / maxVal) * 100);
                const predPct = Math.round((item.predicted_sales / maxVal) * 100);
                return (
                  <div key={item.month} className="space-y-2">
                    <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
                      <span>{item.month} 2026</span>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-emerald-700 font-bold">
                          Actual: ₹{item.actual_sales.toLocaleString("en-IN")}
                        </span>
                        <span className="text-slate-500">
                          Predicted: ₹{item.predicted_sales.toLocaleString("en-IN")}
                        </span>
                        <span className="text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded font-bold">
                          {item.variance_percent > 0 ? `+${item.variance_percent}%` : `${item.variance_percent}%`}
                        </span>
                      </div>
                    </div>
                    {/* Double Bar */}
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                          style={{ width: `${actPct}%` }}
                        />
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-400 rounded-full opacity-70 transition-all duration-500"
                          style={{ width: `${predPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Trending Categories */}
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
            <h3 className="font-serif text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">
              Top Categories
            </h3>
            <div className="space-y-4">
              {data.trending_categories?.map((cat: any) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-800">
                    <span>{cat.category}</span>
                    <span className="text-emerald-700 font-bold">{cat.growth}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full rounded-full"
                      style={{ width: `${cat.share * 2}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-100 text-xs text-emerald-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-emerald-900">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>Unmet Demand Signal</span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  High customer search demand for Midi Denim Dresses and Cotton Chanderi Kurtas this week.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Row: Best Sellers & Slow Moving Stock Rescue */}
        {/* Settings Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Settings
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Configure your shop delivery time window and owner contact email used in orders and chatbot replies.
              </p>
            </div>
            <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
              Live in Store & Chatbot
            </span>
          </div>

          {/* Delivery Time Settings */}
          <div className="space-y-3 pb-5 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="text-sm font-bold text-slate-800">Delivery Time</h4>
              <span className="text-xs text-slate-500">
                Preview: &ldquo;Your order will be delivered in{" "}
                <strong className="text-emerald-700">
                  {deliveryMinDays === deliveryMaxDays
                    ? deliveryMinDays === 1
                      ? "1 day"
                      : `${deliveryMinDays} days`
                    : `${deliveryMinDays} to ${deliveryMaxDays} days`}
                </strong>
                .&rdquo;
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimum Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={deliveryMinDays}
                  onChange={(e) => setDeliveryMinDays(Math.max(1, parseInt(e.target.value || "1", 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maximum Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={deliveryMaxDays}
                  onChange={(e) => setDeliveryMaxDays(Math.max(1, parseInt(e.target.value || "1", 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={handleSaveDeliveryTime}
                  disabled={isSavingDelivery}
                  className="w-full px-5 py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-sm font-bold shadow-2xs transition-all active:scale-98 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSavingDelivery ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Delivery Time</span>
                  )}
                </button>
              </div>
            </div>
            {deliverySaveMessage && (
              <p className={`text-xs font-semibold ${deliverySaveMessage.type === "success" ? "text-emerald-700" : "text-rose-600"}`}>
                {deliverySaveMessage.text}
              </p>
            )}
          </div>

          {/* Return & Pickup Settings */}
          <div className="space-y-3 pb-5 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="text-sm font-bold text-slate-800">Returns &amp; Pickup Window</h4>
              <span className="text-xs text-slate-500">
                Return window: <strong className="text-emerald-700">{returnWindowDays} days</strong> • Pickup within{" "}
                <strong className="text-emerald-700">{pickupDays} days</strong>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Return Window (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={returnWindowDays}
                  onChange={(e) => setReturnWindowDays(Math.max(1, parseInt(e.target.value || "7", 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pickup Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={pickupDays}
                  onChange={(e) => setPickupDays(Math.max(1, parseInt(e.target.value || "2", 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={handleSaveReturnSettings}
                  disabled={isSavingReturnSettings}
                  className="w-full px-5 py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-sm font-bold shadow-2xs transition-all active:scale-98 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSavingReturnSettings ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Return Settings</span>
                  )}
                </button>
              </div>
            </div>
            {returnSaveMessage && (
              <p className={`text-xs font-semibold ${returnSaveMessage.type === "success" ? "text-emerald-700" : "text-rose-600"}`}>
                {returnSaveMessage.text}
              </p>
            )}
          </div>

          {/* Shop & Invoice Settings */}
          <div className="space-y-3 pb-5 border-b border-slate-100">
            <h4 className="text-sm font-bold text-slate-800">Shop &amp; Invoice Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="ShopSense AI Boutique"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Phone</label>
                <input
                  type="text"
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Address</label>
                <input
                  type="text"
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  placeholder="12 MG Road, Bengaluru"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Number (Optional)</label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  placeholder="e.g. 29ABCDE1234F1Z5"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Charge (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveShopSettings}
                disabled={isSavingShop}
                className="px-5 py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-sm font-bold shadow-2xs transition-all disabled:opacity-60 cursor-pointer flex items-center gap-2"
              >
                {isSavingShop ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Shop &amp; Invoice Settings</span>
                )}
              </button>
              {shopSaveMessage && (
                <p className={`text-xs font-semibold ${shopSaveMessage.type === "success" ? "text-emerald-700" : "text-rose-600"}`}>
                  {shopSaveMessage.text}
                </p>
              )}
            </div>
          </div>

          {/* Negotiation Rules */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  AI Sales Agent Negotiation Rules
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Control whether the chat agent can offer a single-use bargain coupon (capped at 10% max).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-slate-300">
                <input
                  type="checkbox"
                  checked={negotiationEnabled}
                  onChange={(e) => setNegotiationEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Negotiation {negotiationEnabled ? "ON" : "OFF"}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Max Bargain Discount (0–10%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step="0.5"
                  value={negotiationMaxPct}
                  onChange={(e) => setNegotiationMaxPct(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Min Order Amount for Bargaining (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  value={negotiationMinOrder}
                  onChange={(e) => setNegotiationMinOrder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 bg-white"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveNegotiationSettings}
                disabled={isSavingNegotiation}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold shadow-2xs transition-all disabled:opacity-60 cursor-pointer flex items-center gap-2"
              >
                {isSavingNegotiation ? "Saving..." : "Save Negotiation Rules"}
              </button>
              {negotiationSaveMessage && (
                <p className={`text-xs font-semibold ${negotiationSaveMessage.type === "success" ? "text-emerald-700" : "text-rose-600"}`}>
                  {negotiationSaveMessage.text}
                </p>
              )}
            </div>
          </div>

          {/* Owner Contact Email */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Owner Contact Email
              </label>
              <input
                type="email"
                value={ownerEmailInput}
                onChange={(e) => setOwnerEmailInput(e.target.value)}
                placeholder="kudshiyakathooon@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-slate-50/50"
              />
            </div>
            <div className="sm:self-end">
              <button
                type="button"
                onClick={handleSaveEmail}
                disabled={isSavingEmail}
                className="w-full sm:w-auto px-5 py-2.5 bg-[#008069] hover:bg-[#00705b] text-white rounded-xl text-sm font-bold shadow-2xs transition-all active:scale-98 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {isSavingEmail ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Email</span>
                )}
              </button>
            </div>
          </div>
          {emailSaveMessage && (
            <p className={`text-xs font-semibold ${emailSaveMessage.type === "success" ? "text-emerald-700" : "text-rose-600"}`}>
              {emailSaveMessage.text}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-serif text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">Most Wishlisted</h3>
            <div className="divide-y divide-slate-100">
              {data.most_wishlisted?.map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{item.name}</span>
                  <span className="text-sm font-bold text-pink-700">{item.count} wishlists</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-serif text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">Most Added to Cart</h3>
            <div className="divide-y divide-slate-100">
              {data.most_added_to_cart?.map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{item.name}</span>
                  <span className="text-sm font-bold text-emerald-700">{item.count} in carts</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Best Sellers */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h3 className="font-serif text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">
              Top Best-Selling Outfits
            </h3>
            <div className="divide-y divide-slate-100">
              {data.best_sellers?.map((prod: any) => (
                <div key={prod.id} className="py-3.5 flex items-center justify-between">
                  <div>
                    <h5 className="text-sm font-bold text-slate-900">{prod.name}</h5>
                    <span className="text-xs text-slate-500 font-mono">
                      SKU: {prod.sku} • {prod.category}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">
                      ₹{prod.revenue.toLocaleString("en-IN")}
                    </div>
                    <span className="text-xs text-emerald-700 font-semibold">
                      {prod.units_sold} units sold
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Slow Moving Stock Recommendations */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Inventory Campaign Suggestions
              </h3>
              <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2.5 py-0.5 rounded-full border border-slate-200">
                Actionable
              </span>
            </div>
            <div className="space-y-3">
              {data.slow_moving?.map((item: any, idx: number) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex justify-between items-center text-sm font-bold text-slate-900">
                    <span>{item.product_name}</span>
                    <span className="text-amber-700 font-normal text-xs">
                      {item.stock_on_hand} in stock / {item.units_sold_30d} sold 30d
                    </span>
                  </div>
                  <div className="text-xs text-emerald-800 font-semibold">
                    {item.suggested_bundle}
                  </div>
                  <div className="text-xs text-slate-600">
                    Recommended action: {item.recommended_action}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
