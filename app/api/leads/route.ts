import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { createLeadSchema } from "@/lib/validators";
import { apiError, apiSuccess, checkRateLimit } from "@/lib/utils";

export async function POST(req: NextRequest) {
  // Rate limit enquiry form: 3 per IP per 10 minutes
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const { allowed } = checkRateLimit(`enquiry:${ip}`, 3, 600_000);
  if (!allowed) {
    return apiError("Too many submissions. Please wait before trying again.", 429);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON", 400);
  }

  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Validation failed", 422, parsed.error.flatten());
  }

  const { name, phone, email, productId, productName, quantity, message } =
    parsed.data;

  // honeypot is validated in schema (must be empty) so bots are already rejected

  const lead = await prisma.lead.create({
    data: {
      name,
      phone,
      email: email || null,
      productId: productId || null,
      productName,
      quantity,
      message: message || null,
      status: "NEW",
    },
  });

  return apiSuccess({ lead: { id: lead.id } }, 201);
}

export async function GET(req: NextRequest) {
  // Only ADMIN and SALES can view leads
  const { requireRole, AuthError } = await import("@/lib/auth");
  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["ADMIN", "SALES"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const today = url.searchParams.get("today") === "true";

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const where: Parameters<typeof prisma.lead.findMany>[0]["where"] = {
    ...(status && { status: status as "NEW" | "CONTACTED" | "CONVERTED" | "LOST" }),
    ...(today && {
      followUpDate: { lte: endOfDay }, // include overdue (< today) and today
    }),
    // SALES can only see their assigned leads
    ...(user.role === "SALES" && { assignedToId: user.userId }),
  };

  const leads = await prisma.lead.findMany({
    where,
    orderBy: [{ followUpDate: "asc" }, { createdAt: "desc" }],
    include: {
      assignedTo: { select: { name: true, email: true } },
      notes: { orderBy: { createdAt: "desc" }, take: 1 },
      product: { select: { name: true, slug: true } },
    },
  });

  return apiSuccess({ leads });
}
