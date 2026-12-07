"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminDemandRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/pricing");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
      Redirecting to Pricing & Demand...
    </div>
  );
}
