import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils";

const validateSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().int().positive(),
    })
  ),
});

/**
 * Validate guest/client cart against live DB prices & stock.
 * Never trust localStorage prices — always return authoritative DB values.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = validateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Invalid cart payload", 400);
  }

  const productIds = parsed.data.items.map((i) => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, isActive: true },
    select: { id: true, name: true, slug: true, priceInPaise: true, stock: true, imageUrl: true },
  });

  const validated = parsed.data.items
    .map((item) => {
      const p = products.find((prod) => prod.id === item.productId);
      if (!p) return null;
      return {
        productId: p.id,
        name: p.name,
        slug: p.slug,
        priceInPaise: p.priceInPaise,
        stock: p.stock,
        imageUrl: p.imageUrl,
        requestedQty: item.quantity,
        validQty: Math.min(item.quantity, p.stock),
        outOfStock: p.stock === 0,
      };
    })
    .filter(Boolean);

  return apiSuccess({ items: validated });
}
