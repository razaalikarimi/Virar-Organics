import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { createOrder } from "@/lib/services/order.service";
import { getRazorpay } from "@/lib/razorpay";
import { requireRole, AuthError } from "@/lib/auth";
import { checkoutSchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";
import { InsufficientStockError } from "@/lib/services/stock.service";

export async function POST(req: NextRequest) {
  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["CUSTOMER", "ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError)
      return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const {
    items,
    paymentMethod,
    shippingName,
    shippingPhone,
    shippingAddress,
    shippingCity,
    shippingPincode,
  } = parsed.data;

  try {
    if (paymentMethod === "RAZORPAY") {
      // For Razorpay: first calculate total server-side, then create Razorpay order,
      // then create our DB order with the Razorpay order ID.
      // We need the total before the DB transaction (to pass to Razorpay).
      const products = await prisma.product.findMany({
        where: { id: { in: items.map((i) => i.productId) }, isActive: true },
        select: { id: true, priceInPaise: true, name: true, stock: true },
      });

      // Server-side total calculation — never trust client prices
      let totalPaise = 0;
      for (const item of items) {
        const product = products.find((p) => p.id === item.productId);
        if (!product) {
          return apiError(`Product not found: ${item.productId}`, 404);
        }
        if (product.stock < item.quantity) {
          return apiError(`Insufficient stock for: ${product.name}`, 409);
        }
        totalPaise += product.priceInPaise * item.quantity;
      }

      // Create Razorpay order (paise, INR)
      const rzpOrder = await getRazorpay().orders.create({
        amount: totalPaise,
        currency: "INR",
        receipt: `vo_${Date.now()}`,
      });

      // Create our DB order (stock is decremented atomically in this transaction)
      const order = await createOrder({
        userId: user.userId,
        items,
        paymentMethod: "RAZORPAY",
        shippingName,
        shippingPhone,
        shippingAddress,
        shippingCity,
        shippingPincode,
        razorpayOrderId: rzpOrder.id,
      });

      return apiSuccess(
        {
          order: {
            id: order.id,
            totalAmountPaise: order.totalAmountPaise,
            razorpayOrderId: rzpOrder.id,
          },
          paymentMethod: "RAZORPAY",
        },
        201
      );
    } else {
      // COD: create order directly (stock decremented atomically)
      const order = await createOrder({
        userId: user.userId,
        items,
        paymentMethod: "COD",
        shippingName,
        shippingPhone,
        shippingAddress,
        shippingCity,
        shippingPincode,
      });

      return apiSuccess(
        {
          order: {
            id: order.id,
            totalAmountPaise: order.totalAmountPaise,
          },
          paymentMethod: "COD",
        },
        201
      );
    }
  } catch (e) {
    if (e instanceof InsufficientStockError) {
      return apiError(e.message, 409);
    }
    console.error("[orders] unexpected error:", e);
    return apiError("Failed to create order. Please try again.", 500);
  }
}

export async function GET(req: NextRequest) {
  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["CUSTOMER", "ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const url = new URL(req.url);
  const statusFilter = url.searchParams.get("status");

  // Customers see only their own orders; admins see all (with optional status filter)
  const where = {
    ...(user.role === "CUSTOMER" ? { userId: user.userId } : {}),
    ...(statusFilter && statusFilter !== "ALL"
      ? { status: statusFilter as "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED" }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
      orderItems: {
        include: { product: { select: { slug: true, imageUrl: true } } },
      },
    },
  });

  return apiSuccess({ orders });
}
