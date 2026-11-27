import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { leadStatusSchema, createLeadNoteSchema } from "@/lib/validators";
import { requireRole, AuthError } from "@/lib/auth";
import { apiError, apiSuccess } from "@/lib/utils";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["ADMIN", "SALES"]);
  } catch (e) {
    if (e instanceof AuthError) return apiError(e.message, e.status);
    return apiError("Authentication error", 401);
  }

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      notes: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true } } },
      },
      assignedTo: { select: { name: true, email: true } },
      product: { select: { name: true, slug: true } },
    },
  });

  if (!lead) return apiError("Lead not found", 404);

  // SALES can only view their own leads
  if (user.role === "SALES" && lead.assignedToId !== user.userId) {
    return apiError("Not found", 404);
  }

  return apiSuccess({ lead });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    user = await requireRole(["ADMIN", "SALES"]);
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

  // Parse as either status update or note addition
  const statusParsed = leadStatusSchema.safeParse(body);
  if (statusParsed.success) {
    const lead = await prisma.lead.update({
      where: { id },
      data: { status: statusParsed.data.status },
    });
    return apiSuccess({ lead });
  }

  const noteParsed = createLeadNoteSchema.safeParse(body);
  if (noteParsed.success) {
    const { note, followUpDate } = noteParsed.data;

    // Add note and optionally update follow-up date
    const [leadNote] = await prisma.$transaction([
      prisma.leadNote.create({
        data: {
          leadId: id,
          authorId: user.userId,
          note,
        },
      }),
      ...(followUpDate !== undefined
        ? [
            prisma.lead.update({
              where: { id },
              data: { followUpDate: followUpDate ? new Date(followUpDate) : null },
            }),
          ]
        : []),
    ]);

    return apiSuccess({ note: leadNote }, 201);
  }

  return apiError("Validation failed", 422);
}
