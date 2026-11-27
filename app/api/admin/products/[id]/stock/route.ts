import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/auth";
import { stockAdjustSchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";
import { logStockMovement } from "@/lib/services/stock.service";

/** Adjust product stock by a delta with a reason (admin stock management). */
export async function POST(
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

  const parsed = stockAdjustSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { delta, reason } = parsed.data;

  // Atomic stock update — ensure stock doesn't go below 0
  const updated = await prisma.$transaction(async (tx) => {
    if (delta < 0) {
      // For negative deltas, use conditional update to prevent going below 0
      const result = await tx.$executeRaw`
        UPDATE "Product"
        SET stock = stock + ${delta}
        WHERE id = ${id} AND stock + ${delta} >= 0
      `;
      if (result === 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }
    } else {
      await tx.product.update({
        where: { id },
        data: { stock: { increment: delta } },
      });
    }

    const product = await tx.product.findUnique({
      where: { id },
      select: { id: true, stock: true, name: true },
    });

    await logStockMovement(tx, id, delta, `ADMIN_ADJUST: ${reason}`);
    return product;
  });

  return apiSuccess({ product: updated });
}
