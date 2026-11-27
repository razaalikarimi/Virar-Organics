import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * cn — merge Tailwind class names (shadcn/ui standard helper).
 * Uses clsx for conditional logic, twMerge to deduplicate conflicting classes.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format an integer paise value as an Indian Rupee string.
 * e.g. 25000 -> "₹250.00"
 */
export function formatPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(paise / 100);
}

/** Convert rupees (number) to paise for storage. */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Convert paise back to rupees. */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/** Generate a URL-friendly slug from a string. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Get the start of "today" in IST (Asia/Kolkata, UTC+5:30).
 * Critical for the admin dashboard — "today's orders" uses IST boundaries.
 */
export function getISTStartOfDay(date: Date = new Date()): Date {
  const istDateStr = date.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  return new Date(`${istDateStr}T00:00:00+05:30`);
}

/** Get the start of the current month in IST. */
export function getISTStartOfMonth(date: Date = new Date()): Date {
  const istDateStr = date.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const [year, month] = istDateStr.split("-");
  return new Date(`${year}-${month}-01T00:00:00+05:30`);
}

/** Consistent API error response shape. */
export function apiError(
  message: string,
  status: number,
  details?: unknown
): Response {
  return Response.json({ error: message, ...(details ? { details } : {}) }, { status });
}

/** Consistent API success response. */
export function apiSuccess<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

/**
 * Simple in-memory rate limiter.
 * For production, replace with Upstash Redis. This covers basic abuse prevention.
 */
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (entry.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: limit - entry.count };
}

/** Format a date for display in IST. */
export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Format a datetime for display in IST. */
export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
