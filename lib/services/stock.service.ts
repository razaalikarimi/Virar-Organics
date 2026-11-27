/**
 * Stock service — the ONLY place where stock is decremented or restored.
 * All callers must go through these functions to ensure the atomic
 * conditional-update pattern is applied consistently.
 *
 * Problem 1 solution: We NEVER do read-then-write.
 * Instead we use: UPDATE Product SET stock = stock - qty WHERE id = ? AND stock >= qty
 * If affectedRows = 0, the product is out of stock → transaction is aborted.
 */

import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export class InsufficientStockError extends Error {
  constructor(public productName: string) {
    super(`Insufficient stock for: ${productName}`);
    this.name = "InsufficientStockError";
  }
}

export interface CartItem {
  productId: string;
  quantity: number;
}

/**
 * Atomically decrement stock for multiple cart items within a given transaction.
 * Items are sorted by productId to ensure a consistent lock order,
 * preventing deadlocks when multiple transactions run concurrently.
 *
 * Returns the product details (name, priceInPaise) needed to create OrderItems.
 */
export async function decrementStockAtomic(
  tx: Prisma.TransactionClient,
  items: CartItem[]
): Promise<Array<{ productId: string; name: string; priceInPaise: number; quantity: number }>> {
  // Sort by productId for deterministic lock ordering (prevents deadlocks)
  const sorted = [...items].sort((a, b) => a.productId.localeCompare(b.productId));

  const results: Array<{
    productId: string;
    name: string;
    priceInPaise: number;
    quantity: number;
  }> = [];

  for (const item of sorted) {
    // Atomic conditional decrement — if stock < qty, 0 rows updated → exception
    // This is the core of Problem 1: no separate SELECT needed
    const updated = await tx.$executeRaw`
      UPDATE "Product"
      SET stock = stock - ${item.quantity}
      WHERE id = ${item.productId}
        AND stock >= ${item.quantity}
        AND "isActive" = true
    `;

    if (updated === 0) {
      // Fetch product name for the error message (read after failed write, safe here)
      const product = await tx.product.findUnique({
        where: { id: item.productId },
        select: { name: true, stock: true },
      });
      throw new InsufficientStockError(product?.name ?? item.productId);
    }

    // Fetch the final product details for the order item snapshot
    const product = await tx.product.findUnique({
      where: { id: item.productId },
      select: { name: true, priceInPaise: true },
    });

    if (!product) {
      throw new InsufficientStockError(item.productId);
    }

    results.push({
      productId: item.productId,
      name: product.name,
      priceInPaise: product.priceInPaise,
      quantity: item.quantity,
    });
  }

  return results;
}

/**
 * Log a stock movement for audit purposes.
 * Call within the same transaction as the stock change.
 */
export async function logStockMovement(
  tx: Prisma.TransactionClient,
  productId: string,
  delta: number,
  reason: string,
  orderId?: string
): Promise<void> {
  await tx.stockMovement.create({
    data: { productId, delta, reason, orderId },
  });
}

/**
 * Restore stock for all items in an order.
 * Uses stockRestored flag + conditional update to ensure exactly-once restoration.
 * Returns true if stock was restored, false if already done.
 */
export async function restoreOrderStock(orderId: string): Promise<boolean> {
  return await prisma.$transaction(async (tx) => {
    // Conditional update: only proceed if stockRestored is still false
    // This is the exactly-once guard (Problem 1)
    const order = await tx.order.updateMany({
      where: { id: orderId, stockRestored: false },
      data: { stockRestored: true },
    });

    if (order.count === 0) {
      // Already restored — harmless no-op
      return false;
    }

    // Fetch order items to know what to restore
    const items = await tx.orderItem.findMany({
      where: { orderId },
      select: { productId: true, quantity: true, nameSnapshot: true },
    });

    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });

      await logStockMovement(
        tx,
        item.productId,
        +item.quantity, // positive delta = stock returned
        "ORDER_CANCELLED",
        orderId
      );
    }

    return true;
  });
}
