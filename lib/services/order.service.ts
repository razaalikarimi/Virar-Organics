/**
 * Order service — creates orders and handles payment state transitions.
 * Both the client-side Razorpay verify endpoint and the webhook handler
 * call markOrderPaid(). By centralising here, whichever fires first wins
 * and the second call is a harmless no-op. (Problem 2 solution)
 */

import prisma from "@/lib/prisma";
import { decrementStockAtomic, logStockMovement } from "./stock.service";
import { CartItem } from "./stock.service";
import { InsufficientStockError } from "./stock.service";

export { InsufficientStockError };

export interface CreateOrderInput {
  userId: string;
  items: CartItem[];
  paymentMethod: "RAZORPAY" | "COD";
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPincode: string;
  razorpayOrderId?: string; // only for RAZORPAY payment
}

/**
 * Create an order inside a single DB transaction.
 * Atomically decrements stock for every item.
 * If any item is out of stock, the entire transaction rolls back.
 *
 * Server-side price recalculation: we fetch prices from DB, never trust client.
 */
export async function createOrder(input: CreateOrderInput) {
  return await prisma.$transaction(async (tx) => {
    // Atomic stock decrement for all items (sorted by productId to prevent deadlocks)
    const productDetails = await decrementStockAtomic(tx, input.items);

    // Calculate total server-side from DB prices (Problem 1: client prices ignored)
    const totalAmountPaise = productDetails.reduce(
      (sum, p) => sum + p.priceInPaise * p.quantity,
      0
    );

    // Create the order
    const order = await tx.order.create({
      data: {
        userId: input.userId,
        paymentMethod: input.paymentMethod,
        paymentStatus: "PENDING",
        status: "PENDING",
        totalAmountPaise,
        shippingName: input.shippingName,
        shippingPhone: input.shippingPhone,
        shippingAddress: input.shippingAddress,
        shippingCity: input.shippingCity,
        shippingPincode: input.shippingPincode,
        razorpayOrderId: input.razorpayOrderId,
        // COD orders: stock is already committed; Razorpay: reserved until paid
        stockRestored: false,
        orderItems: {
          create: productDetails.map((p) => ({
            productId: p.productId,
            nameSnapshot: p.name,
            priceAtPurchase: p.priceInPaise,
            quantity: p.quantity,
          })),
        },
      },
      include: { orderItems: true },
    });

    // Audit log for every item's stock decrement
    for (const p of productDetails) {
      await logStockMovement(tx, p.productId, -p.quantity, "ORDER_PLACED", order.id);
    }

    return order;
  });
}

/**
 * Mark an order as PAID — idempotent.
 *
 * Problem 2 (three-layer idempotency):
 * Layer (a): Caller stores Razorpay eventId in WebhookEvent before calling here.
 * Layer (b): We use updateMany with status='PENDING' — if 0 rows updated, already paid.
 * Layer (c): razorpayPaymentId UNIQUE constraint catches any race condition.
 *
 * Returns true if the order was freshly marked paid, false if it was already processed.
 */
export async function markOrderPaid(
  orderId: string,
  razorpayPaymentId: string
): Promise<boolean> {
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: "PENDING", // only transition from PENDING → PAID
    },
    data: {
      status: "PAID",
      paymentStatus: "PAID",
      razorpayPaymentId,
    },
  });

  // 0 affected rows means already paid — harmless no-op
  return result.count > 0;
}

/**
 * Cancel an order and restore stock (exactly once).
 * Allowed transitions: PENDING → CANCELLED, PAID → CANCELLED (admin only).
 */
export async function cancelOrder(
  orderId: string,
  allowedFromStatuses: Array<"PENDING" | "PAID"> = ["PENDING"]
): Promise<{ cancelled: boolean; stockRestored: boolean }> {
  return await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { orderItems: { select: { productId: true, quantity: true } } },
    });

    if (!order || !allowedFromStatuses.includes(order.status as "PENDING" | "PAID")) {
      return { cancelled: false, stockRestored: false };
    }

    // Cancel order first
    await tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
    });

    // Restore stock only once (stockRestored guard)
    if (order.stockRestored) {
      return { cancelled: true, stockRestored: false };
    }

    await tx.order.update({
      where: { id: orderId },
      data: { stockRestored: true },
    });

    for (const item of order.orderItems) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
      await logStockMovement(
        tx,
        item.productId,
        item.quantity,
        "ORDER_CANCELLED",
        orderId
      );
    }

    return { cancelled: true, stockRestored: true };
  });
}

/**
 * Expire unpaid Razorpay orders older than a given age and restore their stock.
 * Called by the Vercel Cron endpoint every 15 minutes.
 * Returns the list of expired order IDs.
 */
export async function expireUnpaidOrders(olderThanMinutes = 15): Promise<string[]> {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);

  // Find PENDING Razorpay orders older than cutoff
  const staleOrders = await prisma.order.findMany({
    where: {
      status: "PENDING",
      paymentMethod: "RAZORPAY",
      createdAt: { lt: cutoff },
      stockRestored: false,
    },
    select: { id: true },
  });

  const expiredIds: string[] = [];

  for (const { id } of staleOrders) {
    const { cancelled } = await cancelOrder(id, ["PENDING"]);
    if (cancelled) expiredIds.push(id);
  }

  return expiredIds;
}
