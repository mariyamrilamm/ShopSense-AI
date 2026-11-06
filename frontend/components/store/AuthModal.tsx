"use client";

import React, { useState } from "react";
import { X, Sparkles, Shield, Lock, Mail, User } from "lucide-react";
import { useAuth } from "@/lib/authContext";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("customer");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password, fullName, role);
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickLogin = async (asAdmin: boolean) => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      if (asAdmin) {
        await login("admin@shopsense.ai", "Admin@ShopSense2026");
      } else {
        await login("sophia@shopsense.ai", "Sophia@2026");
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Quick sign-in failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-brand-100 overflow-hidden">
        {/* Header Gradient */}
        <div className="bg-gradient-to-r from-brand-500 to-brand-600 text-white p-6 pb-8 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-white/80 hover:text-white rounded-full hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-white/20 mx-auto flex items-center justify-center text-white mb-2 shadow-inner">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-2xl font-bold">
            {isRegister ? "Join ShopSense AI" : "Welcome Back"}
          </h3>
          <p className="text-xs text-brand-100 mt-1">
            Access personalized AI styling, digital wardrobe, and try-on studio.
          </p>
        </div>

        {/* Form Area */}
        <div className="p-6 -mt-4 bg-white rounded-t-3xl">
          {errorMsg && (
            <div className="p-3 mb-4 rounded-xl bg-red-50 text-red-600 text-xs font-medium border border-red-100">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isRegister && (
              <div>
                <label className="text-[11px] font-bold text-gray-700 block mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="Sophia Sharma"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-700 block mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:shadow-md hover:shadow-brand-300 transition-all mt-2"
            >
              {isSubmitting ? "Please wait..." : isRegister ? "Create Account" : "Sign In"}
            </button>
          </form>

          {/* Quick Demo Login Buttons */}
          <div className="mt-5 pt-4 border-t border-gray-100">
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block text-center mb-2 font-bold">
              Instant Demo Access
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin(true)}
                className="py-2 px-3 rounded-xl border border-brand-200 bg-brand-50/60 text-brand-700 text-xs font-semibold hover:bg-brand-100 transition-colors flex items-center justify-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5 text-brand-600" />
                <span>Admin Login</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin(false)}
                className="py-2 px-3 rounded-xl border border-gray-200 bg-gray-50 text-gray-700 text-xs font-semibold hover:bg-gray-100 transition-colors flex items-center justify-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-gray-600" />
                <span>Customer Login</span>
              </button>
            </div>
          </div>

          <div className="text-center mt-4">
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setErrorMsg(null);
              }}
              className="text-xs text-brand-600 hover:underline font-medium"
            >
              {isRegister ? "Already have an account? Sign In" : "Need an account? Sign Up"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
