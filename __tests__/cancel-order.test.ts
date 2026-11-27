import { describe, it, expect, vi, beforeEach } from "vitest";

const mockOrderFindUnique = vi.fn();
const mockOrderUpdate = vi.fn();
const mockProductUpdate = vi.fn();
const mockStockMovementCreate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  default: {
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        order: {
          findUnique: (...args: unknown[]) => mockOrderFindUnique(...args),
          update: (...args: unknown[]) => mockOrderUpdate(...args),
        },
        product: {
          update: (...args: unknown[]) => mockProductUpdate(...args),
        },
        stockMovement: {
          create: (...args: unknown[]) => mockStockMovementCreate(...args),
        },
      }),
  },
}));

import { cancelOrder } from "@/lib/services/order.service";

describe("Order Cancellation Stock Return", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("cancels PENDING order and restores stock exactly once", async () => {
    mockOrderFindUnique.mockResolvedValueOnce({
      id: "ord_1",
      status: "PENDING",
      stockRestored: false,
      orderItems: [{ productId: "prod_1", quantity: 3 }],
    });

    const res = await cancelOrder("ord_1", ["PENDING"]);
    expect(res).toEqual({ cancelled: true, stockRestored: true });
    expect(mockProductUpdate).toHaveBeenCalledWith({
      where: { id: "prod_1" },
      data: { stock: { increment: 3 } },
    });
    expect(mockStockMovementCreate).toHaveBeenCalledTimes(1);
  });

  it("does NOT restore stock twice if stockRestored is already true", async () => {
    mockOrderFindUnique.mockResolvedValueOnce({
      id: "ord_1",
      status: "PENDING",
      stockRestored: true,
      orderItems: [{ productId: "prod_1", quantity: 3 }],
    });

    const res = await cancelOrder("ord_1", ["PENDING"]);
    expect(res).toEqual({ cancelled: true, stockRestored: false });
    expect(mockProductUpdate).not.toHaveBeenCalled();
  });
});
