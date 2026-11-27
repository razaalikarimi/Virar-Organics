import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getAuthUserFromRequestEdge } from "@/lib/auth-edge";

/**
 * Middleware: enforce authentication and role-based routing.
 *
 * Uses Edge-compatible Web Crypto JWT verification (`getAuthUserFromRequestEdge`)
 * so `/checkout`, `/orders`, and `/admin` work reliably in Edge Runtime.
 * Full RBAC enforcement happens again in each API Route Handler (defence in depth).
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const user = await getAuthUserFromRequestEdge(request);

  // ─── Admin routes: require ADMIN or SALES role ─────────────────────────────
  if (pathname.startsWith("/admin")) {
    if (!user) {
      return NextResponse.redirect(new URL("/login?redirect=/admin", request.url));
    }
    if (user.role === "CUSTOMER") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    // SALES can ONLY access /admin/leads and /admin/follow-ups
    if (
      user.role === "SALES" &&
      !pathname.startsWith("/admin/leads") &&
      !pathname.startsWith("/admin/follow-ups")
    ) {
      return NextResponse.redirect(new URL("/admin/leads", request.url));
    }
  }

  // ─── Checkout and my-orders: require any authenticated user ───────────────
  if (pathname.startsWith("/checkout") || pathname.startsWith("/orders")) {
    if (!user) {
      return NextResponse.redirect(
        new URL(`/login?redirect=${encodeURIComponent(pathname)}`, request.url)
      );
    }
  }

  // ─── Cron endpoint: protected by secret token ─────────────────────────────
  if (pathname.startsWith("/api/cron")) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/checkout/:path*",
    "/orders/:path*",
    "/api/cron/:path*",
  ],
};
