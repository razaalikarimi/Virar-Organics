import { requireRole, AuthError } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { apiError, apiSuccess, getISTStartOfDay, getISTStartOfMonth } from "@/lib/utils";

/**
 * Admin dashboard statistics.
 * Uses IST (Asia/Kolkata) for date boundaries — business is in India.
 */
export async function GET() {
  try {
    await requireRole(["ADMIN"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const now = new Date();
  const istToday = getISTStartOfDay(now);
  const istMonthStart = getISTStartOfMonth(now);

  const [
    todayOrders,
    monthRevenue,
    newLeads,
    lowStockProducts,
    recentOrders,
    monthlyOrdersRaw,
  ] = await Promise.all([
    // Orders placed today (IST)
    prisma.order.count({
      where: {
        createdAt: { gte: istToday },
        status: { not: "CANCELLED" },
      },
    }),

    // Revenue this month (only PAID/SHIPPED/DELIVERED orders, excluding CANCELLED)
    prisma.order.aggregate({
      where: {
        createdAt: { gte: istMonthStart },
        status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
      },
      _sum: { totalAmountPaise: true },
    }),

    // New leads count
    prisma.lead.count({ where: { status: "NEW" } }),

    // Low stock: products with stock < 10 (adjust threshold as needed)
    prisma.product.findMany({
      where: { isActive: true, stock: { lt: 10 } },
      orderBy: { stock: "asc" },
      select: { id: true, name: true, stock: true, slug: true },
      take: 10,
    }),

    // Recent 5 orders for dashboard feed
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        user: { select: { name: true, email: true } },
        orderItems: { select: { nameSnapshot: true, quantity: true } },
      },
    }),

    // Monthly order counts for the chart (last 7 days)
    prisma.$queryRaw<Array<{ date: string; count: bigint; revenue: bigint }>>`
      SELECT 
        TO_CHAR("createdAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') as date,
        COUNT(*) as count,
        COALESCE(SUM("totalAmountPaise"), 0) as revenue
      FROM "Order"
      WHERE "createdAt" >= NOW() - INTERVAL '7 days'
        AND status NOT IN ('CANCELLED')
      GROUP BY TO_CHAR("createdAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
      ORDER BY date ASC
    `,
  ]);

  return apiSuccess({
    stats: {
      todayOrders,
      monthRevenuePaise: monthRevenue._sum.totalAmountPaise ?? 0,
      newLeads,
    },
    lowStockProducts,
    recentOrders,
    // Convert BigInt to Number for JSON serialization
    chart: monthlyOrdersRaw.map((row) => ({
      date: row.date,
      orders: Number(row.count),
      revenue: Number(row.revenue),
    })),
  });
}
