import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/auth";
import { createProductSchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";
import { slugify } from "@/lib/utils";

export async function GET(req: NextRequest) {
  // Public catalog is in /api/products — this is for admin table with all products
  try {
    await requireRole(["ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true, slug: true } },
      _count: { select: { orderItems: true } },
    },
  });

  return apiSuccess({ products });
}

export async function POST(req: NextRequest) {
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

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { name, description, priceInPaise, stock, categoryId, imageUrl, isActive } =
    parsed.data;

  const slug = slugify(name);

  // Check slug uniqueness
  const existing = await prisma.product.findUnique({ where: { slug } });
  if (existing) {
    return apiError("A product with this name already exists", 409);
  }

  const product = await prisma.product.create({
    data: {
      name,
      slug,
      description,
      priceInPaise,
      stock,
      categoryId,
      imageUrl: imageUrl || null,
      isActive: isActive ?? true,
    },
  });

  return apiSuccess({ product }, 201);
}
