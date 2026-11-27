import { describe, it, expect, vi, beforeEach } from "vitest";
import { decrementStockAtomic, InsufficientStockError } from "@/lib/services/stock.service";

describe("Stock Service — Atomic Decrement (Problem 1)", () => {
  const makeMockTx = (affectedRows: number) => ({
    $executeRaw: vi.fn().mockResolvedValue(affectedRows),
    product: {
      findUnique: vi.fn().mockResolvedValue({
        name: "Turmeric Powder",
        priceInPaise: 7500,
        stock: 0,
      }),
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("decrements stock atomically when stock >= quantity", async () => {
    const tx = makeMockTx(1);
    const items = [{ productId: "prod_1", quantity: 1 }];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await decrementStockAtomic(tx as any, items);

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(res).toEqual([
      {
        productId: "prod_1",
        name: "Turmeric Powder",
        priceInPaise: 7500,
        quantity: 1,
      },
    ]);
  });

  it("throws InsufficientStockError when conditional UPDATE affects 0 rows", async () => {
    const tx = makeMockTx(0);
    const items = [{ productId: "prod_1", quantity: 2 }];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(decrementStockAtomic(tx as any, items)).rejects.toThrow(
      InsufficientStockError
    );
  });

  it("sorts items by productId to enforce deterministic lock ordering (prevents deadlocks)", async () => {
    const order: string[] = [];
    const tx = {
      $executeRaw: vi.fn().mockImplementation((_strings: unknown, _qty: unknown, id: string) => {
        order.push(id);
        return Promise.resolve(1);
      }),
      product: {
        findUnique: vi.fn().mockResolvedValue({ name: "Item", priceInPaise: 1000 }),
      },
    };

    const items = [
      { productId: "prod_z", quantity: 1 },
      { productId: "prod_a", quantity: 1 },
      { productId: "prod_m", quantity: 1 },
    ];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await decrementStockAtomic(tx as any, items);
    expect(order).toEqual(["prod_a", "prod_m", "prod_z"]);
  });
});
