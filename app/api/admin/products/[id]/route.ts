import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/auth";
import { updateProductSchema, stockAdjustSchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";
import { logStockMovement } from "@/lib/services/stock.service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await requireRole(["ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      stockMovements: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!product) return apiError("Product not found", 404);
  return apiSuccess({ product });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await requireRole(["ADMIN"]);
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

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const product = await prisma.product.update({
    where: { id },
    data: parsed.data,
  });

  return apiSuccess({ product });
}

/** DELETE — soft-delete if product has orders, hard-delete otherwise. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await requireRole(["ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const orderCount = await prisma.orderItem.count({ where: { productId: id } });

  if (orderCount > 0) {
    // Soft delete: just mark as inactive (data integrity preserved for order history)
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    return apiSuccess({ message: "Product deactivated (has existing orders)" });
  }

  await prisma.product.delete({ where: { id } });
  return apiSuccess({ message: "Product deleted" });
}
