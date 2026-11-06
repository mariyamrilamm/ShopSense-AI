import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/authContext";
import { CartProvider } from "@/lib/cartContext";

export const metadata: Metadata = {
  title: "ShopSense AI - AI-Powered Fashion Shopping & Retail Intelligence",
  description: "Find your perfect style with personalized AI shopping recommendations, virtual try-on, and retail intelligence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream-50 font-sans selection:bg-brand-200 selection:text-brand-900">
        <AuthProvider>
          <CartProvider>
            {children}
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
