import { NextRequest } from "next/server";
import { expireUnpaidOrders } from "@/lib/services/order.service";
import { apiSuccess } from "@/lib/utils";

/**
 * Vercel Cron endpoint: expire unpaid Razorpay orders older than 15 minutes.
 * Protected by CRON_SECRET via middleware.ts.
 * Configure in vercel.json with schedule: "every 15 minutes"
 */
export async function GET(_req: NextRequest) {
  const expired = await expireUnpaidOrders(15);
  console.log(`[cron] expired ${expired.length} unpaid orders:`, expired);
  return apiSuccess({ expired, count: expired.length });
}
