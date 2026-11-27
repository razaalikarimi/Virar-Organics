import prisma from "@/lib/prisma";
import { apiSuccess } from "@/lib/utils";

export async function GET() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
  return apiSuccess({ categories });
}
