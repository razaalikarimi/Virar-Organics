import { describe, it, expect, vi, beforeEach } from "vitest";

process.env.JWT_SECRET = "test_jwt_secret_for_vitest";

const mockGetAuthUser = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    getAuthUser: () => mockGetAuthUser(),
    requireRole: async (allowedRoles: Array<"ADMIN" | "SALES" | "CUSTOMER">) => {
      const user = await mockGetAuthUser();
      if (!user) throw new actual.AuthError("Not authenticated", 401);
      if (!allowedRoles.includes(user.role)) {
        throw new actual.AuthError("Forbidden: insufficient permissions", 403);
      }
      return user;
    },
  };
});

vi.mock("@/lib/prisma", () => ({
  default: {
    product: { findMany: vi.fn().mockResolvedValue([]) },
    order: { findMany: vi.fn().mockResolvedValue([]) },
    lead: { findMany: vi.fn().mockResolvedValue([]) },
  },
}));

import { GET as adminProductsGET } from "@/app/api/admin/products/route";
import { GET as ordersGET } from "@/app/api/orders/route";
import { GET as adminDashboardGET } from "@/app/api/admin/dashboard/route";
import { GET as leadsGET } from "@/app/api/leads/route";
import { NextRequest } from "next/server";

describe("Server-side RBAC Enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetAuthUser.mockResolvedValue(null);
    const res = await adminProductsGET(new NextRequest("http://localhost/api/admin/products"));
    expect(res.status).toBe(401);
  });

  it("returns 403 when SALES token accesses product, order, or dashboard APIs", async () => {
    mockGetAuthUser.mockResolvedValue({
      userId: "sales_1",
      role: "SALES",
      name: "Sales Exec",
      email: "sales@virarorganics.test",
    });

    const prodRes = await adminProductsGET(
      new NextRequest("http://localhost/api/admin/products")
    );
    expect(prodRes.status).toBe(403);

    const ordRes = await ordersGET(new NextRequest("http://localhost/api/orders"));
    expect(ordRes.status).toBe(403);

    const dashRes = await adminDashboardGET();
    expect(dashRes.status).toBe(403);
  });

  it("allows SALES token on CRM leads API (200)", async () => {
    mockGetAuthUser.mockResolvedValue({
      userId: "sales_1",
      role: "SALES",
      name: "Sales Exec",
      email: "sales@virarorganics.test",
    });

    const leadsRes = await leadsGET(new NextRequest("http://localhost/api/leads"));
    expect(leadsRes.status).toBe(200);
  });

  it("returns 403 when CUSTOMER token accesses admin products or leads API", async () => {
    mockGetAuthUser.mockResolvedValue({
      userId: "cust_1",
      role: "CUSTOMER",
      name: "Customer",
      email: "customer@virarorganics.test",
    });

    const prodRes = await adminProductsGET(
      new NextRequest("http://localhost/api/admin/products")
    );
    expect(prodRes.status).toBe(403);

    const leadsRes = await leadsGET(new NextRequest("http://localhost/api/leads"));
    expect(leadsRes.status).toBe(403);
  });
});
