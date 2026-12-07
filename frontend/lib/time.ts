/**
 * Time utility for ShopSense AI.
 * Parses UTC timestamps (with or without 'Z') and displays in Indian Standard Time (IST, Asia/Kolkata).
 */

export function parseUTC(dateInput?: Date | string | number | null): Date {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return dateInput;
  if (typeof dateInput === "number") return new Date(dateInput);

  let s = String(dateInput).trim();
  if (!s) return new Date();

  // If already ends with Z or has timezone offset (+05:30, -04:00, etc.), parse directly
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  // If ISO string like '2026-11-25T05:45:00' or '2026-11-25 05:45:00', append Z as DB stores UTC
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(s)) {
    s = s.replace(" ", "T") + "Z";
    const d = new Date(s);
    return isNaN(d.getTime()) ? new Date() : d;
  }

  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

/**
 * Formats a timestamp into simple IST time format: e.g. "10:45 AM"
 */
export function formatISTTime(dateInput?: Date | string | number | null): string {
  const d = parseUTC(dateInput);
  return d.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
}

/**
 * Formats a timestamp into IST Date & Time format: e.g. "25 Nov 2026, 10:45 AM"
 */
export function formatISTDateTime(dateInput?: Date | string | number | null): string {
  const d = parseUTC(dateInput);
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).replace(/\b(am|pm)\b/gi, (m) => m.toUpperCase());
}
