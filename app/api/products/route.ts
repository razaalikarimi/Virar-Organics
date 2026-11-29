import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { productQuerySchema } from "@/lib/validators";
import { apiError, apiSuccess } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());

  const parsed = productQuerySchema.safeParse(queryParams);
  if (!parsed.success) {
    return apiError("Invalid query parameters", 400, parsed.error.flatten());
  }

  const { category, search, page, limit } = parsed.data;
  const skip = (page - 1) * limit;

  // Build where clause dynamically
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(category && {
      category: { slug: category },
    }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { name: true, slug: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return Response.json(
    {
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: skip + limit < total,
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
      },
    }
  );
}
