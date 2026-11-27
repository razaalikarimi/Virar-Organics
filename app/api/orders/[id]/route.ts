import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/auth";
import { orderStatusSchema } from "@/lib/validators";
import { cancelOrder } from "@/lib/services/order.service";
import { apiError, apiSuccess } from "@/lib/utils";

// Valid status transitions (enforced server-side)
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["CUSTOMER", "ADMIN", "SALES"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      orderItems: {
        include: { product: { select: { slug: true, imageUrl: true } } },
      },
      user: { select: { name: true, email: true, phone: true } },
    },
  });

  if (!order) return apiError("Order not found", 404);

  // Customers can only see their own orders (server-side check, not just middleware)
  if (user.role === "CUSTOMER" && order.userId !== user.userId) {
    return apiError("Not found", 404); // return 404 not 403 to avoid order ID enumeration
  }

  return apiSuccess({ order });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = orderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { status: newStatus } = parsed.data;

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) return apiError("Order not found", 404);

  const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(newStatus)) {
    return apiError(
      `Cannot transition from ${order.status} to ${newStatus}`,
      400
    );
  }

  if (newStatus === "CANCELLED") {
    const { cancelled } = await cancelOrder(id, [order.status as "PENDING" | "PAID"]);
    if (!cancelled) return apiError("Could not cancel order", 400);
    return apiSuccess({ message: "Order cancelled and stock restored" });
  }

  const updated = await prisma.order.update({
    where: { id },
    data: { status: newStatus },
  });

  return apiSuccess({ order: updated });
}
