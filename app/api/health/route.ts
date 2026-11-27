import prisma from "@/lib/prisma";
import { apiSuccess } from "@/lib/utils";

/**
 * Health check endpoint for uptime monitoring (e.g., UptimeRobot / Vercel checks).
 * Verifies both app responsiveness and PostgreSQL connectivity.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiSuccess({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
  } catch {
    return Response.json(
      { status: "error", db: "disconnected" },
      { status: 503 }
    );
  }
}
