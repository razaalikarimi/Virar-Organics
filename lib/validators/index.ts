/**
 * Zod validators for all API inputs.
 * Centralised here so the same schema is shared between client-side forms
 * and server-side Route Handlers — single source of truth.
 */
import { z } from "zod";

// ─── Auth ────────────────────────────────────────────────────────────────────

export const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")
    .optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password too long"), // bcrypt silently truncates at 72 chars
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

// ─── Products ─────────────────────────────────────────────────────────────────

export const productQuerySchema = z.object({
  category: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(12),
});

export const createProductSchema = z.object({
  name: z.string().min(2).max(200),
  description: z.string().min(10),
  priceInPaise: z.number().int().positive("Price must be positive"),
  stock: z.number().int().min(0),
  categoryId: z.string().cuid("Invalid category"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
});

export const updateProductSchema = createProductSchema.partial();

export const stockAdjustSchema = z.object({
  delta: z.number().int().refine((n) => n !== 0, "Delta cannot be zero"),
  reason: z.string().min(3, "Reason is required"),
});

// ─── Checkout ─────────────────────────────────────────────────────────────────

export const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().cuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Cart cannot be empty"),
  paymentMethod: z.enum(["RAZORPAY", "COD"]),
  shippingName: z.string().min(2),
  shippingPhone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Invalid mobile number"),
  shippingAddress: z.string().min(5),
  shippingCity: z.string().min(2),
  shippingPincode: z
    .string()
    .regex(/^\d{6}$/, "Pincode must be 6 digits"),
});

// ─── Razorpay ─────────────────────────────────────────────────────────────────

export const razorpayVerifySchema = z.object({
  razorpayOrderId: z.string(),
  razorpayPaymentId: z.string(),
  razorpaySignature: z.string(),
  internalOrderId: z.string().cuid(), // our DB order id
});

// ─── Orders (admin) ──────────────────────────────────────────────────────────

export const orderStatusSchema = z.object({
  status: z.enum(["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"]),
});

// ─── Leads ───────────────────────────────────────────────────────────────────

export const createLeadSchema = z.object({
  name: z.string().min(2, "Name required"),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().email().optional().or(z.literal("")),
  productId: z.string().cuid().optional(),
  productName: z.string().min(1, "Product name required"),
  quantity: z.number().int().positive().default(1),
  message: z.string().max(1000).optional(),
  // Honeypot field — bots fill this, humans leave it blank
  honeypot: z.string().max(0, "Bot detected").optional(),
});

export const leadStatusSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "CONVERTED", "LOST"]),
});

export const createLeadNoteSchema = z.object({
  note: z.string().min(1).max(2000),
  followUpDate: z.string().datetime().optional().nullable(),
});
