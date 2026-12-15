export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api-proxy";

export const resolveMediaUrl = (url?: string | null): string => {
  if (!url || typeof url !== "string" || !url.trim()) {
    return "/placeholder-dress.svg";
  }
  let clean = url.trim();
  if (clean.includes("127.0.0.1:8000")) {
    clean = clean.replace(/https?:\/\/127\.0\.0\.1:8000/, "/api-proxy");
  }
  if (clean.includes("localhost:8000")) {
    clean = clean.replace(/https?:\/\/localhost:8000/, "/api-proxy");
  }
  if (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:")
  ) {
    return clean;
  }
  const path = clean.startsWith("/") ? clean : `/${clean}`;
  if (path.startsWith("/uploads/")) {
    return `/api-proxy${path}`;
  }
  return path;
};

export const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
  const target = e.currentTarget;
  if (!target.dataset.triedBackend) {
    target.dataset.triedBackend = "true";
    const src = target.getAttribute("src") || "";
    if (src.includes("/uploads/")) {
      const cleanPath = src.replace(/^https?:\/\/[^/]+/, "");
      if (!cleanPath.startsWith("/api-proxy")) {
        target.src = `/api-proxy${cleanPath.startsWith("/") ? "" : "/"}${cleanPath}`;
        return;
      }
    }
  }
  target.src = "/placeholder-dress.svg";
};

let activePageSessionId: string | null = null;

export const getGuestId = (): string => {
  if (typeof window === "undefined") return "guest-server";
  let guestId = localStorage.getItem("shopsense_guest_id");
  if (!guestId) {
    guestId = "guest_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
    localStorage.setItem("shopsense_guest_id", guestId);
  }
  return guestId;
};

export const getSessionId = (): string => {
  if (typeof window === "undefined") return "default-session";
  if (!activePageSessionId) {
    activePageSessionId = "sess_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
  }
  return activePageSessionId;
};

export const resetSessionId = (): string => {
  if (typeof window === "undefined") return "default-session";
  activePageSessionId = "sess_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
  return activePageSessionId;
};

export interface CustomerAccount {
  id: number;
  name: string;
  phone: string;
}

export const getCustomerToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("shopsense_customer_token");
};

export const setCustomerToken = (token: string) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("shopsense_customer_token", token);
  }
};

export const getStoredCustomer = (): CustomerAccount | null => {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("shopsense_customer");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const setStoredCustomer = (customer: CustomerAccount) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("shopsense_customer", JSON.stringify(customer));
  }
};

export const clearCustomerAuth = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("shopsense_customer_token");
    localStorage.removeItem("shopsense_customer");
  }
};

export const getAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("shopsense_token");
};

export const setAuthToken = (token: string) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("shopsense_token", token);
  }
};

export const getAdminPassword = (): string | null => {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("shopsense_admin_password");
};

export const setAdminPassword = (password: string) => {
  if (typeof window !== "undefined") {
    sessionStorage.setItem("shopsense_admin_password", password);
    sessionStorage.setItem("shopsense_admin_authenticated", "true");
  }
};

export const clearAdminPassword = () => {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem("shopsense_admin_password");
    sessionStorage.removeItem("shopsense_admin_authenticated");
  }
};

export const clearAuthToken = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("shopsense_token");
    localStorage.removeItem("shopsense_user");
  }
};

export const getStoredUser = () => {
  if (typeof window === "undefined") return null;
  const userStr = localStorage.getItem("shopsense_user");
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
};

export const setStoredUser = (user: any) => {
  if (typeof window !== "undefined") {
    localStorage.setItem("shopsense_user", JSON.stringify(user));
  }
};

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const customerToken = getCustomerToken();
  const adminPassword = getAdminPassword();
  const sessionId = getSessionId();

  const headers: Record<string, string> = {
    "X-Session-Id": sessionId,
    "X-Guest-Id": getGuestId(),
    ...(options.headers as Record<string, string> || {}),
  };

  if (adminPassword) {
    headers["X-Admin-Password"] = adminPassword;
  }

  if (customerToken) {
    headers["X-Customer-Token"] = customerToken;
  }

  // Only set Content-Type if body is not FormData
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `API request failed with status ${response.status}`);
  }

  return response.json();
}
